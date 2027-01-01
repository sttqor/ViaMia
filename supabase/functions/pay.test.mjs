// Оплата целиком без сети: pay-init и pay-result с поддельными Deno, базой и Freedom Pay
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { sigString } from "./_shared/freedompay.js";

// md5 в Deno — из jsr, здесь — из node; база — поддельная
const STUBS = {
  "jsr:@supabase/supabase-js@2": "export const createClient = () => globalThis.fakeDb;",
  "./md5.js": 'export { md5 } from "../_shared/md5.js";',
  "../_shared/md5.js": 'import { createHash } from "node:crypto"; export const md5 = async (s) => createHash("md5").update(s).digest("hex");',
};
registerHooks({ resolve: (name, ctx, next) => (STUBS[name] ? { url: `data:text/javascript,${encodeURIComponent(STUBS[name])}`, shortCircuit: true } : next(name, ctx)) });

const env = { FREEDOMPAY_MERCHANT_ID: "1", FREEDOMPAY_SECRET: "s", USD_TO_KGS: "87.5", SUPABASE_URL: "https://db" };
let tables, invoices, handler, status;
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
        if (v[0]?.kind === "refund" && tables[name].some((r) => r.kind === "refund" && r.payload.payment === v[0].payload.payment)) return { error: { code: "23505", message: "dup" } };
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
globalThis.fetch = async (url, init) => {
  if (url.endsWith("/get_status3.php")) return new Response(status);
  if (url.endsWith("/pay-result")) return result(new Request("https://x", { method: "POST", body: init.body }));
  invoices.push(Object.fromEntries(init.body));
  return new Response(`<response><pg_status>ok</pg_status><pg_payment_id>p${invoices.length}</pg_payment_id><pg_redirect_url>https://pay/${invoices.length}</pg_redirect_url></response>`);
};
await import("./pay-init/index.js");
const init = handler;
await import("./pay-result/index.js");
const result = handler;
await import("./pay-sweep/index.js");
const sweep = async () => (await handler()).json();
globalThis.fakeDb.rpc = async () => ({ data: tables.payment_attempts.map(({ booking_id, payment_id }) => ({ booking_id, payment_id })) });

const pay = async (extra = {}) => (await init(new Request("https://x", { method: "POST", body: JSON.stringify({ booking_id: "b", ...extra }) }))).json();
const kinds = () => tables.booking_events.map((e) => [e.kind, e.to_user ?? e.to_agency, e.payload.why]);
const notify = async (extra = {}) => {
  const p = { pg_order_id: "b", pg_payment_id: "p1", pg_amount: "875.00", pg_currency: "KGS", pg_result: "1", ...extra };
  p.pg_sig = createHash("md5").update(sigString("pay-result", p, "s")).digest("hex");
  return (await result(new Request("https://x", { method: "POST", body: new URLSearchParams(p) }))).text();
};

beforeEach(() => {
  env.USD_TO_KGS = "87.5";
  delete env.FREEDOMPAY_TESTING;
  invoices = [];
  status = "<response><pg_status>ok</pg_status><pg_payment_status>new</pg_payment_status></response>";
  tables = { booking_requests: [{ id: "b", code: "C", user_id: "u", agency_id: "a", status: "confirmed", date: "2999-01-01", total_usd: 100 }], payment_attempts: [], booking_events: [], admins: [{ user_id: "adm" }] };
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
  assert.match(await notify({ pg_result: "0", pg_payment_id: "p2" }), /not paid/);
  assert.notEqual((await pay()).url, second.url);
});

test("курс сменился между счётом и оплатой — оплата принята, другая сумма — нет", async () => {
  await pay();
  env.USD_TO_KGS = "95";
  assert.match(await notify({ pg_amount: "10.00" }), /amount mismatch/);
  assert.match(await notify(), /<pg_status>ok/);
  assert.equal(tables.booking_requests[0].paid_amount, 875);
  assert.deepEqual(kinds().map(([k]) => k), ["refund", "paid", "paid"]);
});

test("повтор уведомления ничего не меняет, второй платёж отклоняется, чужая подпись не проходит", async () => {
  await pay();
  await notify();
  assert.match(await notify(), /<pg_status>ok/);
  assert.match(await notify({ pg_payment_id: "p2", pg_can_reject: "1" }), /rejected/);
  assert.equal(tables.booking_requests[0].payment_id, "p1");
  const bad = await result(new Request("https://x?pg_order_id=b&pg_result=1&pg_sig=x"));
  assert.equal(bad.status, 403);
  assert.doesNotMatch(await bad.text(), /pg_sig/);
});

// пока pay-result считал, бронь изменилась: правка срабатывает прямо перед записью оплаты
async function during(change, run) {
  const { from } = globalThis.fakeDb;
  globalThis.fakeDb.from = (name) => {
    const api = from(name);
    const { update } = api;
    api.update = (p) => (Object.assign(tables.booking_requests[0], change), update(p));
    return api;
  };
  try {
    return await run();
  } finally {
    globalThis.fakeDb.from = from;
  }
}

test("бронь отменили в момент оплаты — возврат, а не «оплачено»", async () => {
  await pay();
  assert.match(await during({ status: "cancelled" }, notify), /<pg_status>ok/);
  assert.deepEqual(kinds(), [["refund", "adm", "inactive"]]);
  assert.equal(tables.booking_requests[0].payment_id, "p1");
});

test("два платежа одновременно — о втором узнаёт админ", async () => {
  await pay();
  await during({ paid_at: "2026-12-24", payment_id: "p0" }, notify);
  assert.deepEqual(kinds(), [["refund", "adm", "twice"]]);
  assert.equal(tables.booking_requests[0].payment_id, "p0");
});

test("деньги списаны, а бронь не засчитать — возврат просим у админа, «оплачено» никому не пишем", async () => {
  await pay();
  tables.booking_requests[0].status = "cancelled";
  assert.match(await notify({ pg_can_reject: "1" }), /rejected/);
  assert.deepEqual(kinds(), []);
  assert.match(await notify(), /<pg_status>ok/);
  assert.deepEqual(kinds(), [["refund", "adm", "inactive"]]);
  assert.match(await notify({ pg_payment_id: "p2" }), /<pg_status>ok/);
  assert.deepEqual(kinds()[1], ["refund", "adm", "twice"]);
});

test("не та сумма: отказ, а если уже списано — возврат", async () => {
  await pay();
  assert.match(await notify({ pg_amount: "10", pg_can_reject: "1" }), /rejected/);
  assert.deepEqual(kinds(), []);
  await notify({ pg_amount: "10" });
  await notify({ pg_amount: "10" }); // повтор уведомления — вторая просьба не нужна
  assert.deepEqual(kinds(), [["refund", "adm", "amount"]]);
  assert.ok(!tables.booking_requests[0].paid_at);
});

test("тестовый платёж засчитывается только в тестовом режиме", async () => {
  await pay();
  assert.match(await notify({ pg_testing_mode: "1" }), /test payment/);
  assert.ok(!tables.booking_requests[0].paid_at);
  env.FREEDOMPAY_TESTING = "1";
  await notify({ pg_testing_mode: "1" });
  assert.ok(tables.booking_requests[0].paid_at);
});

test("поздний отказ по прежнему счёту не стирает новый", async () => {
  await pay();
  tables.payment_attempts[0].created_at = new Date(Date.now() - 3600_000).toISOString();
  const second = await pay();
  await notify({ pg_result: "0", pg_payment_id: "p1" });
  assert.deepEqual(await pay(), second);
});

test("сумма на кнопке — та же, что в счёте; счёт она не создаёт", async () => {
  assert.deepEqual(await pay({ quote: true }), { amount: 875, currency: "KGS" });
  assert.equal(invoices.length, 0);
  await pay({ app: true });
  assert.equal(invoices[0].pg_amount, "875.00");
  assert.match(invoices[0].pg_success_url, /paid=C&app=1$/);
  env.USD_TO_KGS = "95";
  assert.equal((await pay({ quote: true })).amount, 875);
});

test("прошедшая дата, Freedom Pay или база недоступны — понятная ошибка", async () => {
  const { fetch } = globalThis;
  globalThis.fetch = async () => {
    throw new TypeError("network");
  };
  assert.equal((await pay()).error, "provider");
  globalThis.fetch = fetch;
  tables.booking_requests[0].date = "2020-01-01";
  assert.equal((await pay()).error, "past_date");
  tables = {};
  assert.equal((await pay()).error, "server");
});

const paidStatus = (extra = "") =>
  `<response><pg_status>ok</pg_status><pg_payment_status>success</pg_payment_status><pg_amount>875</pg_amount><pg_currency>KGS</pg_currency>${extra}</response>`;

test("начатую и брошенную оплату заменяет новый счёт, поздняя вторая отклоняется", async () => {
  const first = await pay();
  const process = (card) => `<response><pg_status>ok</pg_status><pg_payment_status>process</pg_payment_status>${card}</response>`;
  status = process("");
  assert.deepEqual(await pay(), first); // только открыли страницу — счёт тот же
  status = process("<pg_card_name>QA</pg_card_name>");
  assert.equal((await pay({ quote: true })).amount, 875);
  assert.equal(invoices.length, 1);
  assert.notEqual((await pay()).url, first.url);
  await notify({ pg_payment_id: "p2" });
  assert.match(await notify({ pg_payment_id: "p1", pg_can_reject: "1" }), /rejected/);
  assert.equal(tables.booking_requests[0].payment_id, "p2");
});

test("оплачено, но база не записала — нового счёта нет", async () => {
  const first = await pay();
  status = paidStatus();
  const { fetch } = globalThis;
  globalThis.fetch = async (url, init) => (url.endsWith("/pay-result") ? new Response("db_error", { status: 500 }) : fetch(url, init));
  const again = await pay();
  tables.payment_attempts[0].created_at = new Date(Date.now() - 3600_000).toISOString();
  const late = await pay();
  globalThis.fetch = fetch;
  assert.deepEqual(again, first);
  assert.equal(late.error, "provider");
  assert.equal(tables.payment_attempts.length, 1);
  assert.equal(invoices.length, 1);
});

test("телефон из брони уходит в форму оплаты, другой контакт — нет", async () => {
  tables.booking_requests[0].contact = "+996 (555) 12-34-56";
  await pay();
  assert.equal(invoices[0].pg_user_phone, "996555123456");
  tables.payment_attempts = [];
  tables.booking_requests[0].contact = "@tourist";
  await pay();
  assert.equal(invoices[1].pg_user_phone, undefined);
});

test("уведомление потерялось — билет сам узнаёт об оплате, второго счёта нет", async () => {
  await pay();
  tables.payment_attempts[0].created_at = new Date(Date.now() - 3600_000).toISOString();
  status = paidStatus();
  assert.equal((await pay({ quote: true })).error, "already_paid");
  assert.equal(tables.booking_requests[0].payment_id, "p1");
  assert.deepEqual(kinds().map(([k]) => k), ["paid", "paid"]);
  assert.equal(invoices.length, 1);
});

test("уведомление потерялось, билет не открывали — сверка сама отмечает оплату", async () => {
  await pay();
  assert.deepEqual(await sweep(), { checked: 1, settled: 0 }); // ещё не платили
  assert.ok(!tables.booking_requests[0].paid_at);
  status = paidStatus();
  assert.deepEqual(await sweep(), { checked: 1, settled: 1 });
  assert.equal(tables.booking_requests[0].payment_id, "p1");
  assert.deepEqual(kinds().map(([k]) => k), ["paid", "paid"]);
});

test("сверка нашла деньги за отменённую бронь — просит возврат; уже возвращены — молчит", async () => {
  await pay();
  tables.booking_requests[0].status = "cancelled";
  status = paidStatus("<pg_refund_amount>-875.00</pg_refund_amount>");
  await sweep();
  assert.deepEqual(kinds(), []);
  status = paidStatus();
  await sweep();
  assert.deepEqual(kinds(), [["refund", "adm", "inactive"]]);
});

test("платят столько, сколько записано в заявке, даже если курс сменился", async () => {
  tables.booking_requests[0].fee_kgs = 874;
  env.USD_TO_KGS = "95";
  assert.equal((await pay({ quote: true })).amount, 874);
});

test("возвращённый или тестовый платёж по статусу бронь не оплачивает", async () => {
  await pay();
  for (const extra of ["<pg_refund_amount>-875.00</pg_refund_amount>", "<pg_testing_mode>1</pg_testing_mode>"]) {
    status = paidStatus(extra);
    assert.equal((await pay({ quote: true })).amount, 875);
    assert.ok(!tables.booking_requests[0].paid_at);
  }
});

test("«ещё платит» не отменяет счёт; деньги списываются сразу", async () => {
  const first = await pay();
  await notify({ pg_result: "2" });
  assert.deepEqual(await pay(), first);
  assert.equal(invoices[0].pg_auto_clearing, "1");
});
