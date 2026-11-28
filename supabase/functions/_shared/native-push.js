// Нативный push для приложения (Expo): android — FCM HTTP v1, iphone — APNs. Без Deno-API, только WebCrypto.
// Тест — supabase/functions/native-push.test.mjs. Зовёт push-send/index.js.

export const FCM_SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
export const FCM_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const ACCENT = "#D4532B";

const enc = new TextEncoder();

export function b64url(data) {
  const bytes = typeof data === "string" ? enc.encode(data) : new Uint8Array(data);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// PEM (PKCS8) → ArrayBuffer; \n из секретов бывают литеральными
export function pemToDer(pem) {
  const body = String(pem)
    .replace(/\\n/g, "\n")
    .replace(/-----[^-]+-----/g, "")
    .replace(/\s+/g, "");
  const bin = atob(body);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

const ALGS = {
  RS256: { import: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, sign: { name: "RSASSA-PKCS1-v1_5" } },
  // WebCrypto отдаёт ECDSA как r||s — это и нужно JWS
  ES256: { import: { name: "ECDSA", namedCurve: "P-256" }, sign: { name: "ECDSA", hash: "SHA-256" } },
};

// JWT: header.claims.signature
export async function signJwt(alg, header, claims, pem) {
  const a = ALGS[alg];
  const key = await crypto.subtle.importKey("pkcs8", pemToDer(pem), a.import, false, ["sign"]);
  const input = `${b64url(JSON.stringify({ ...header, alg }))}.${b64url(JSON.stringify(claims))}`;
  const sig = await crypto.subtle.sign(a.sign, key, enc.encode(input));
  return `${input}.${b64url(sig)}`;
}

const nowSec = () => Math.floor(Date.now() / 1000);

// ---------- FCM (android) ----------

// sa — JSON сервис-аккаунта (объект)
export function fcmAssertion(sa, now = nowSec()) {
  return signJwt(
    "RS256",
    { typ: "JWT" },
    { iss: sa.client_email, scope: FCM_SCOPE, aud: FCM_TOKEN_URL, iat: now, exp: now + 3600 },
    sa.private_key
  );
}

export async function fcmAccessToken(sa, fetchFn = fetch) {
  const r = await fetchFn(FCM_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: await fcmAssertion(sa),
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`fcm_auth ${r.status}`);
  return j.access_token;
}

export const fcmUrl = (sa) => `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;

// text — { title, body }; все data-значения у FCM обязаны быть строками
export function buildFcmMessage(token, text, { url, code, tag }) {
  const data = { url: String(url), tag: String(tag) };
  if (code) data.code = String(code);
  return {
    message: {
      token,
      notification: { title: text.title, body: text.body },
      data,
      android: {
        priority: "HIGH",
        notification: { channel_id: "bookings", sound: "default", tag, color: ACCENT },
      },
    },
  };
}

// токен мёртв: 404 / UNREGISTERED, либо INVALID_ARGUMENT именно про токен
// (INVALID_ARGUMENT бывает и от кривого сообщения — тогда токены не трогаем)
export function isFcmGone(status, bodyText = "") {
  const s = String(bodyText);
  if (status === 404 || /UNREGISTERED/.test(s)) return status === 404 || status === 400;
  return status === 400 && /INVALID_ARGUMENT/.test(s) && /registration token/i.test(s);
}

// ---------- APNs (iphone) ----------

export const apnsHost = (sandbox) => (sandbox ? "api.sandbox.push.apple.com" : "api.push.apple.com");

export function apnsJwt(keyPem, keyId, teamId, now = nowSec()) {
  return signJwt("ES256", { kid: keyId }, { iss: teamId, iat: now }, keyPem);
}

export function buildApnsBody(text, { url, tag }) {
  return { aps: { alert: { title: text.title, body: text.body }, sound: "default" }, url, tag };
}

export function buildApnsHeaders(jwt, bundleId, tag) {
  return {
    authorization: `bearer ${jwt}`,
    "apns-topic": bundleId,
    "apns-push-type": "alert",
    "apns-priority": "10",
    "apns-collapse-id": String(tag).slice(0, 64), // у APNs предел 64 байта
    "content-type": "application/json",
  };
}

// токен мёртв: 410, либо 400 BadDeviceToken / Unregistered
export function isApnsGone(status, bodyText = "") {
  if (status === 410) return true;
  return status === 400 && /BadDeviceToken|Unregistered/.test(String(bodyText));
}
