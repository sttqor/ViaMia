// node supabase/functions/native-push.test.mjs
import assert from "node:assert/strict";
import {
  apnsHost,
  apnsJwt,
  b64url,
  buildApnsBody,
  buildApnsHeaders,
  buildFcmMessage,
  fcmAssertion,
  isApnsGone,
  isFcmGone,
} from "./_shared/native-push.js";

const text = { title: "Бронь подтверждена", body: "Тур · 2026-12-20" };
const ctx = { url: "/?ticket=AB12", code: "AB12", tag: "bk-1" };

// FCM: сообщение
const m = buildFcmMessage("tok", text, ctx).message;
assert.equal(m.token, "tok");
assert.deepEqual(m.notification, { title: text.title, body: text.body });
assert.deepEqual(m.data, { url: "/?ticket=AB12", tag: "bk-1", code: "AB12" });
assert.ok(Object.values(m.data).every((v) => typeof v === "string"));
assert.equal(m.android.priority, "HIGH");
assert.deepEqual(m.android.notification, { channel_id: "bookings", sound: "default", tag: "bk-1", color: "#D4532B" });
assert.equal("code" in buildFcmMessage("t", text, { url: "/", tag: "x" }).message.data, false); // без кода

// APNs: тело и заголовки
assert.deepEqual(buildApnsBody(text, ctx), {
  aps: { alert: { title: text.title, body: text.body }, sound: "default" },
  url: "/?ticket=AB12",
  tag: "bk-1",
});
const h = buildApnsHeaders("JWT", "kg.viamia.app", "bk-1");
assert.equal(h.authorization, "bearer JWT");
assert.equal(h["apns-topic"], "kg.viamia.app");
assert.equal(h["apns-push-type"], "alert");
assert.equal(h["apns-priority"], "10");
assert.equal(h["apns-collapse-id"], "bk-1");
assert.equal(apnsHost(true), "api.sandbox.push.apple.com");
assert.equal(apnsHost(false), "api.push.apple.com");

// «токен мёртв»
assert.equal(isFcmGone(404, ""), true);
assert.equal(isFcmGone(400, '{"error":{"status":"INVALID_ARGUMENT"}}'), false);
assert.equal(isFcmGone(400, '{"error":{"status":"INVALID_ARGUMENT","message":"The registration token is not a valid FCM registration token"}}'), true);
assert.equal(isFcmGone(400, '{"details":[{"errorCode":"UNREGISTERED"}]}'), true);
assert.equal(isFcmGone(400, "other"), false);
assert.equal(isFcmGone(500, "UNREGISTERED"), false);
assert.equal(isApnsGone(410, ""), true);
assert.equal(isApnsGone(400, '{"reason":"BadDeviceToken"}'), true);
assert.equal(isApnsGone(400, '{"reason":"Unregistered"}'), true);
assert.equal(isApnsGone(400, '{"reason":"PayloadEmpty"}'), false);
assert.equal(isApnsGone(403, '{"reason":"BadDeviceToken"}'), false);

// JWT: одноразовые ключи
const toPem = async (key) => {
  const der = Buffer.from(await crypto.subtle.exportKey("pkcs8", key)).toString("base64");
  return `-----BEGIN PRIVATE KEY-----\n${der.match(/.{1,64}/g).join("\n")}\n-----END PRIVATE KEY-----\n`;
};
const parse = (jwt) => {
  const p = jwt.split(".");
  assert.equal(p.length, 3);
  const dec = (s) => JSON.parse(Buffer.from(s, "base64url").toString());
  return { header: dec(p[0]), claims: dec(p[1]), sig: Buffer.from(p[2], "base64url") };
};

const ec = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const a = parse(await apnsJwt(await toPem(ec.privateKey), "KEY123", "TEAM456", 1000));
assert.deepEqual(a.header, { kid: "KEY123", alg: "ES256" });
assert.deepEqual(a.claims, { iss: "TEAM456", iat: 1000 });
assert.equal(a.sig.length, 64); // r||s

const rsa = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"]
);
const sa = { client_email: "x@y.iam.gserviceaccount.com", private_key: await toPem(rsa.privateKey) };
const f = parse(await fcmAssertion(sa, 2000));
assert.deepEqual(f.header, { typ: "JWT", alg: "RS256" });
assert.equal(f.claims.iss, sa.client_email);
assert.equal(f.claims.scope, "https://www.googleapis.com/auth/firebase.messaging");
assert.equal(f.claims.aud, "https://oauth2.googleapis.com/token");
assert.equal(f.claims.exp - f.claims.iat, 3600);
assert.equal(f.sig.length, 256);

assert.equal(b64url("??>>"), "Pz8-Pg");
console.log("native-push: ok");
