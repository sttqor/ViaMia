// Создать платёж Freedom Pay за бронь (10% от тура, не меньше 150 сом) по подтверждённой заявке и вернуть ссылку на страницу оплаты.
// Вызывает турист из билета (startPayment и fetchPayQuote в src/api.js): { booking_id } → { url };
// { booking_id, quote: true } → { amount, currency } — сумма для кнопки, та же, что спишется; { app: true } — платят из приложения.
// Секреты (Supabase → Edge Functions → Secrets): FREEDOMPAY_MERCHANT_ID, FREEDOMPAY_SECRET,
// FREEDOMPAY_CURRENCY (KGS|USD, по умолчанию KGS), USD_TO_KGS (курс, обязателен), FREEDOMPAY_TESTING=1 (тест),
// FREEDOMPAY_API (по умолчанию https://api.freedompay.kg), SITE_URL (куда вернуть туриста после оплаты).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { chargeAmount, randomSalt, sigString, xmlTag } from "../_shared/freedompay.js";
import { md5 } from "../_shared/md5.js";

const REUSE_MS = 50 * 60 * 1000; // выставленный счёт открываем повторно, пока он точно жив
const LIFETIME_S = 60 * 60;
const PROVIDER_TIMEOUT_MS = 20_000;
const STATUS_TIMEOUT_MS = 8_000;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    return await init(req);
  } catch (err) {
    console.error("pay-init", err);
    return json({ error: "server" }, 500);
  }
});

async function init(req) {
  const env = (k, d) => Deno.env.get(k) ?? d;
  const merchant = env("FREEDOMPAY_MERCHANT_ID");
  const secret = env("FREEDOMPAY_SECRET");
  if (!merchant || !secret) return json({ error: "payments_off" }, 503); // ключей ещё нет

  // кто платит — по токену туриста
  const url = env("SUPABASE_URL");
  const userClient = createClient(url, env("SUPABASE_ANON_KEY"), {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: auth } = await userClient.auth.getUser();
  if (!auth?.user) return json({ error: "not_signed_in" }, 401);

  const { booking_id, quote, app } = await req.json().catch(() => ({}));
  if (!booking_id) return json({ error: "no_booking" }, 400);

  const admin = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"));
  const { data: b, error: readError } = await admin
    .from("booking_requests")
    .select("id, code, user_id, status, date, total_usd, paid_at, lang, contact, tour:tours(title)")
    .eq("id", booking_id)
    .maybeSingle();
  if (readError) throw new Error(readError.message);
  if (!b || b.user_id !== auth.user.id) return json({ error: "not_found" }, 404);
  if (b.paid_at) return json({ error: "already_paid" }, 409);

  const currency = env("FREEDOMPAY_CURRENCY", "KGS");
  const amount = chargeAmount(b.total_usd, currency, env("USD_TO_KGS"));
  if (!amount) return json({ error: "no_price" }, 409);

  // счёт уже выставлен (второе нажатие, вернулись назад) — открываем его же, второго не создаём
  const attempts = () => admin.from("payment_attempts");
  const current = async () => {
    const { data, error } = await attempts().select("url, amount, currency, payment_id, created_at").eq("booking_id", b.id).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  };
  const attempt = await current();
  // уведомление об оплате потерялось — узнаём сами: билет открыли или нажали «оплатить» снова, второй раз деньги не берём
  const state = attempt?.payment_id && (await settleLost(env, { merchant, secret, url, bookingId: b.id, paymentId: attempt.payment_id }));
  if (state === "settled") return json({ error: "already_paid" }, 409);
  if (b.status !== "confirmed") return json({ error: "not_confirmed" }, 409); // платим только после подтверждения агентством
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bishkek" }).format(new Date());
  if (b.date < today) return json({ error: "past_date" }, 409);
  // карту ввели и ушли со страницы банка — эту оплату Freedom Pay заново не открывает, нужен новый счёт.
  // Если прежняя всё же пройдёт второй, pay-result её отклонит и деньги вернутся
  const alive = attempt && Date.now() - Date.parse(attempt.created_at) < REUSE_MS && (!state || state === "new");
  if (quote) return json(alive ? { amount: Number(attempt.amount), currency: attempt.currency } : { amount: Number(amount), currency });
  if (alive) return json({ url: attempt.url });
  // о прежнем счёте ничего не узнали, а он мог быть оплачен — новый не выдаём, пусть нажмут ещё раз
  if (attempt?.payment_id && !state) return json({ error: "provider" }, 502);
  if (attempt) await attempts().delete().eq("booking_id", b.id).eq("created_at", attempt.created_at);

  const site = env("SITE_URL", "https://osh-explorer2.vercel.app");
  const back = app ? "&app=1" : ""; // платили из приложения — сайт предложит вернуться в него
  const params = {
    pg_order_id: b.id,
    pg_merchant_id: merchant,
    pg_amount: amount,
    pg_currency: currency,
    pg_description: `ViaMia, бронь: ${b.tour?.title || "тур"} (${b.code})`.slice(0, 250),
    pg_salt: randomSalt(),
    pg_result_url: `${url}/functions/v1/pay-result`,
    pg_success_url: `${site}/?paid=${b.code}${back}`,
    pg_failure_url: `${site}/?payfail=${b.code}${back}`,
    pg_language: { ru: "ru", ky: "kg" }[b.lang] ?? "en",
    pg_auto_clearing: "1", // списать сразу: иначе решает настройка мерчанта и деньги могут только заморозиться
    pg_lifetime: String(LIFETIME_S),
    pg_testing_mode: env("FREEDOMPAY_TESTING") === "1" ? "1" : "0",
  };
  if (auth.user.email) params.pg_user_contact_email = auth.user.email;
  const phone = b.contact?.match(/^\+[\d\s()-]{9,20}$/)?.[0].replace(/\D/g, "");
  if (phone) params.pg_user_phone = phone; // иначе форма оплаты спросит телефон ещё раз
  params.pg_sig = await md5(sigString("init_payment.php", params, secret));

  let xml;
  try {
    const res = await fetch(`${env("FREEDOMPAY_API", "https://api.freedompay.kg")}/init_payment.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    xml = await res.text();
  } catch (err) {
    console.error("Freedom Pay unreachable", err);
    return json({ error: "provider" }, 502);
  }
  if (xmlTag(xml, "pg_status") !== "ok") {
    console.error("Freedom Pay init failed", xml.slice(0, 500));
    return json({ error: "provider", detail: xmlTag(xml, "pg_error_description") }, 502);
  }
  const payUrl = xmlTag(xml, "pg_redirect_url");
  if (!payUrl) return json({ error: "provider" }, 502);
  const { error: saveError } = await attempts().insert({
    booking_id: b.id,
    url: payUrl,
    amount: Number(amount),
    currency,
    payment_id: xmlTag(xml, "pg_payment_id"), // по нему pay-result отличает этот счёт от прежнего
  });
  if (!saveError) return json({ url: payUrl });
  // два нажатия разом: победил счёт, записанный первым; не записался вовсе — по нему не платим, сверить будет не с чем
  const winner = saveError.code === "23505" ? await current() : null;
  if (winner) return json({ url: winner.url });
  console.error("Freedom Pay: attempt not saved", b.id, saveError.message);
  return json({ error: "db_error" }, 500);
}

// Спросить Freedom Pay о счёте; оплачен — передать в pay-result то же подписанное уведомление, что прислали бы они:
// все проверки (сумма, отмена, вторая оплата) остаются в одном месте. Засчитано — "settled", иначе статус счёта
// у Freedom Pay (new — карту ещё не вводили, process, success…); не ответили — null, работаем как обычно.
async function settleLost(env, { merchant, secret, url, bookingId, paymentId }) {
  const post = async (address, script, params) => {
    const body = new URLSearchParams({ ...params, pg_sig: await md5(sigString(script, params, secret)) });
    const res = await fetch(address, { method: "POST", body, signal: AbortSignal.timeout(STATUS_TIMEOUT_MS) });
    return res.text();
  };
  try {
    const xml = await post(`${env("FREEDOMPAY_API", "https://api.freedompay.kg")}/get_status3.php`, "get_status3.php", {
      pg_merchant_id: merchant,
      pg_payment_id: paymentId,
      pg_salt: randomSalt(),
    });
    const state = xmlTag(xml, "pg_status") === "ok" ? xmlTag(xml, "pg_payment_status") : null;
    const refund = Number(xmlTag(xml, "pg_refund_amount"));
    console.log("Freedom Pay: status", paymentId, state, "refund", refund);
    if (!state) return null;
    if (state !== "success") return xmlTag(xml, "pg_card_name") ? state : "new"; // карту не вводили — счёт ещё годится
    if (refund) return state; // возвращённый платёж бронь не оплачивает
    const notice = {
      pg_order_id: bookingId,
      pg_payment_id: paymentId,
      pg_amount: xmlTag(xml, "pg_amount"),
      pg_currency: xmlTag(xml, "pg_currency"),
      pg_result: "1",
      pg_can_reject: "0",
      pg_salt: randomSalt(),
    };
    if (xmlTag(xml, "pg_testing_mode") === "1") notice.pg_testing_mode = "1";
    return xmlTag(await post(`${url}/functions/v1/pay-result`, "pay-result", notice), "pg_status") === "ok" ? "settled" : null; // оплачен, но не записался — нового счёта не даём
  } catch (err) {
    console.error("Freedom Pay: status not checked", bookingId, paymentId, err);
    return null;
  }
}
