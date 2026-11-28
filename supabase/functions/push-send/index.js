// Отправить Web Push по событию брони. Зовёт база (триггер event_push в
// playbooks/booking-notifications/toolbox/04-push.sql) с телом { event_id }.
// Секрета нет: событие «забирается» один раз (pushed_at), повторный вызов ничего не шлёт.
// Деплой — без проверки JWT (verify_jwt = false).
// Секреты (Supabase → Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
// VAPID_SUBJECT (mailto:… для push-сервисов, по умолчанию почта поддержки).
// Телефоны (таблица native_push_tokens, 05-native-push.sql) — каждый канал по желанию, шлём, если секреты есть:
//   android: FCM_SERVICE_ACCOUNT (весь JSON сервис-аккаунта Firebase одной строкой);
//   iphone:  APNS_KEY (содержимое .p8), APNS_KEY_ID, APNS_TEAM_ID, APNS_BUNDLE_ID (по умолчанию kg.viamia.app),
//            APNS_SANDBOX=1 — тестовый сервер Apple.
// Нет ни одного канала — 503 push_off.
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { pushText, pushUrl } from "../_shared/push-text.js";
import {
  apnsHost,
  apnsJwt,
  buildApnsBody,
  buildApnsHeaders,
  buildFcmMessage,
  fcmAccessToken,
  fcmUrl,
  isApnsGone,
  isFcmGone,
} from "../_shared/native-push.js";

const MAX_AGE_MS = 60 * 60 * 1000; // старше часа — уже не новость
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const env = (k, d) => Deno.env.get(k) ?? d;
  const pub = env("VAPID_PUBLIC_KEY");
  const priv = env("VAPID_PRIVATE_KEY");
  const web = Boolean(pub && priv);
  let fcm = null; // сервис-аккаунт Firebase
  try {
    fcm = JSON.parse(env("FCM_SERVICE_ACCOUNT", "null"));
  } catch {
    console.error("FCM_SERVICE_ACCOUNT: не JSON");
  }
  if (!fcm?.private_key || !fcm?.client_email || !fcm?.project_id) fcm = null;
  const apns = env("APNS_KEY") && env("APNS_KEY_ID") && env("APNS_TEAM_ID");
  if (!web && !fcm && !apns) return json({ error: "push_off" }, 503); // ключей ещё нет

  const { event_id } = await req.json().catch(() => ({}));
  if (typeof event_id !== "string" || !/^[0-9a-f-]{36}$/i.test(event_id)) return json({ error: "bad_event" }, 400);

  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  // забрать событие ровно один раз
  const { data: ev } = await admin
    .from("booking_events")
    .update({ pushed_at: new Date().toISOString() })
    .eq("id", event_id)
    .is("pushed_at", null)
    .select("id, booking_id, to_user, to_agency, kind, payload, created_at")
    .maybeSingle();
  if (!ev) return json({ sent: 0, skip: "taken" });
  if (Date.now() - new Date(ev.created_at).getTime() > MAX_AGE_MS) return json({ sent: 0, skip: "old" });

  let userId = ev.to_user;
  if (!userId && ev.to_agency) {
    const { data: a } = await admin.from("agencies").select("owner_user_id").eq("id", ev.to_agency).maybeSingle();
    userId = a?.owner_user_id;
  }
  if (!userId) return json({ sent: 0, skip: "no_user" });

  // «уведомления о турах» выключены в профиле — не шлём (настройка общая для всех устройств)
  const { data: prof } = await admin.from("profiles").select("settings").eq("id", userId).maybeSingle();
  if (prof?.settings?.notifs === false) return json({ sent: 0, skip: "off" });

  const { data: b } = await admin.from("booking_requests").select("code").eq("id", ev.booking_id).maybeSingle();
  const tag = `bk-${ev.booking_id}`;
  const url = pushUrl(ev, b?.code);
  let sent = 0;
  let goneCount = 0;
  const textFor = (lang) => pushText(ev.kind, ev.payload, lang);

  if (web) {
    const { data: subs } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth, lang").eq("user_id", userId);
    webpush.setVapidDetails(env("VAPID_SUBJECT", "mailto:viamiasupp@gmail.com"), pub, priv);
    const gone = [];
    await Promise.all(
      (subs || []).map(async (s) => {
        const text = textFor(s.lang);
        if (!text) return;
        const msg = JSON.stringify({ ...text, url, tag });
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, msg, {
            TTL: 24 * 3600,
            urgency: "high",
          });
          sent += 1;
        } catch (e) {
          // 404/410 — браузер отписался, подписку убираем
          if (e?.statusCode === 404 || e?.statusCode === 410) gone.push(s.endpoint);
          else console.error("push failed", e?.statusCode, String(e?.body || e).slice(0, 200));
        }
      })
    );
    if (gone.length) await admin.from("push_subscriptions").delete().in("endpoint", gone);
    goneCount += gone.length;
  }

  if (fcm || apns) {
    const platforms = [fcm && "android", apns && "ios"].filter(Boolean);
    const { data: toks } = await admin
      .from("native_push_tokens")
      .select("token, platform, lang")
      .eq("user_id", userId)
      .in("platform", platforms);
    const dead = [];
    // токены доступа — один раз на вызов
    const fcmAuth = fcm && toks?.some((t) => t.platform === "android") ? await fcmAccessToken(fcm).catch((e) => (console.error(String(e)), null)) : null;
    const apnsAuth = apns && toks?.some((t) => t.platform === "ios")
      ? await apnsJwt(env("APNS_KEY"), env("APNS_KEY_ID"), env("APNS_TEAM_ID")).catch((e) => (console.error("apns jwt", String(e)), null))
      : null;
    const bundle = env("APNS_BUNDLE_ID", "kg.viamia.app");
    const apnsBase = `https://${apnsHost(env("APNS_SANDBOX") === "1")}/3/device/`;

    await Promise.all(
      (toks || []).map(async (t) => {
        const text = textFor(t.lang);
        if (!text) return;
        try {
          let res;
          if (t.platform === "android") {
            if (!fcmAuth) return;
            res = await fetch(fcmUrl(fcm), {
              method: "POST",
              headers: { authorization: `Bearer ${fcmAuth}`, "content-type": "application/json" },
              body: JSON.stringify(buildFcmMessage(t.token, text, { url, code: b?.code, tag })),
            });
          } else {
            if (!apnsAuth) return;
            // Deno fetch сам договаривается по ALPN о HTTP/2, который нужен APNs
            res = await fetch(apnsBase + t.token, {
              method: "POST",
              headers: buildApnsHeaders(apnsAuth, bundle, tag),
              body: JSON.stringify(buildApnsBody(text, { url, tag })),
            });
          }
          if (res.ok) {
            sent += 1;
            return;
          }
          const body = await res.text().catch(() => "");
          if ((t.platform === "android" ? isFcmGone : isApnsGone)(res.status, body)) dead.push(t.token);
          else console.error("native push failed", t.platform, res.status, body.slice(0, 200));
        } catch (e) {
          console.error("native push error", t.platform, String(e).slice(0, 200));
        }
      })
    );
    if (dead.length) await admin.from("native_push_tokens").delete().in("token", dead);
    goneCount += dead.length;
  }
  return json({ sent, gone: goneCount });
});
