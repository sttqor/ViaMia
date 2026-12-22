// Оплата целиком без сети: pay-init и pay-result с поддельными Deno, базой и Freedom Pay
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { sigString } from "./_shared/freedompay.js";

// md5 в Deno — из jsr, здесь — из node; база — поддельная
const STUBS = {
  "jsr:@supabase/supabase-js@2": "export const createClient = () => globalThis.fakeDb;",
  "../_shared/md5.js": 'import { createHash } from "node:crypto"; export const md5 = async (s) => createHash("md5").update(s).digest("hex");',
};
registerHooks({ resolve: (name, ctx, next) => (STUBS[name] ? { url: `data:text/javascript,${encodeURIComponent(STUBS[name])}`, shortCircuit: true } : next(name, ctx)) });

const env = { FREEDOMPAY_MERCHANT_ID: "1", FREEDOMPAY_SECRET: "s", USD_TO_KGS: "87.5", SUPABASE_URL: "https://db" };
let tables, invoices, handler;
// ровно те цепочки запросов, что есть в функциях
function from(name) {
  const filters = [];
  let act = () => ({ data: rows() });
  const rows = () => tables[name].filter((r) => filters.every(([k, v]) => (r[k] ?? null) === v));
  const run = async () => act();
  const api = {
    select: () => api,
    eq: (k, v) => (filters.push([k, v]), api),
    is: (k, v) => (filters.push([k, v]), api),
    maybeSingle: async () => ({ data: structuredClone(rows()[0] ?? null) }),
    delete: () => ((act = () => ((tables[name] = tables[name].filter((r) => !rows().includes(r))), {})), api),
    update: (p) => ((act = () => ({ data: rows().map((r) => Object.assign(r, p)) })), api),
    insert: (v) => {
      act = () => {
        if (name === "payment_attempts" && tables[name].some((r) => r.booking_id === v.booking_id)) return { error: { code: "23505", message: "dup" } };
        tables[name].push(...[v].flat().map((r) => ({ created_at: new Date().toISOString(), ...r })));
        return {};
      };
      return api;
    },
    then: (ok, bad) => run().then(ok, bad),
  };
  return api;
}
globalThis.fakeDb = { from, auth: { getUser: async () => ({ data: { user: { id: "u" } } }) } };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (fn) => (handler = fn) };
globalThis.fetch = async (_url, init) => {
  invoices.push(Object.fromEntries(init.body));
  return new Response(`<response><pg_status>ok</pg_status><pg_redirect_url>https://pay/${invoices.length}</pg_redirect_url></response>`);
};
await import("./pay-init/index.js");
const init = handler;
await import("./pay-result/index.js");
const result = handler;

const pay = async () => (await init(new Request("https://x", { method: "POST", body: JSON.stringify({ booking_id: "b" }) }))).json();
const notify = async (extra = {}) => {
  const p = { pg_order_id: "b", pg_payment_id: "p1", pg_amount: "875.00", pg_currency: "KGS", pg_result: "1", ...extra };
  p.pg_sig = createHash("md5").update(sigString("pay-result", p, "s")).digest("hex");
  return (await result(new Request("https://x", { method: "POST", body: new URLSearchParams(p) }))).text();
};

beforeEach(() => {
  env.USD_TO_KGS = "87.5";
  invoices = [];
  tables = { booking_requests: [{ id: "b", code: "C", user_id: "u", agency_id: "a", status: "confirmed", total_usd: 100 }], payment_attempts: [], booking_events: [] };
});

test("повторное и двойное нажатие «оплатить» открывает один и тот же счёт", async () => {
  const both = await Promise.all([pay(), pay()]);
  assert.equal(both[0].url, both[1].url);
  assert.deepEqual(await pay(), both[0]);
  assert.equal(tables.payment_attempts.length, 1);
});

test("просроченный и отклонённый счёт заменяется новым", async () => {
  const first = await pay();
  tables.payment_attempts[0].created_at = new Date(Date.now() - 3600_000).toISOString();
  const second = await pay();
  assert.notEqual(second.url, first.url);
  assert.match(await notify({ pg_result: "0" }), /not paid/);
  assert.notEqual((await pay()).url, second.url);
});

test("курс сменился между счётом и оплатой — оплата принята, другая сумма — нет", async () => {
  await pay();
  env.USD_TO_KGS = "95";
  assert.match(await notify({ pg_amount: "10.00" }), /amount mismatch/);
  assert.match(await notify(), /<pg_status>ok/);
  assert.equal(tables.booking_requests[0].paid_amount, 875);
  assert.equal(tables.booking_events.length, 2);
});

test("повтор уведомления ничего не меняет, второй платёж отклоняется, чужая подпись не проходит", async () => {
  await pay();
  await notify();
  assert.match(await notify(), /<pg_status>ok/);
  assert.match(await notify({ pg_payment_id: "p2", pg_can_reject: "1" }), /rejected/);
  assert.equal(tables.booking_requests[0].payment_id, "p1");
  const bad = await result(new Request("https://x?pg_order_id=b&pg_result=1&pg_sig=x"));
  assert.match(await bad.text(), /bad signature/);
});
