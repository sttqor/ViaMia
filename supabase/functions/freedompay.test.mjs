// node supabase/functions/freedompay.test.mjs — проверка подписи и разбора ответа
import assert from "node:assert";
import { createHash } from "node:crypto";
import { bookingFeeUsd } from "../../src/booking-fee.js";
import { chargeAmount, sigString, xmlResponse, xmlTag } from "./_shared/freedompay.js";

const md5 = (s) => createHash("md5").update(s).digest("hex");
const p = { pg_merchant_id: "1", pg_amount: "25.00", pg_salt: "abc", pg_order_id: "x", pg_sig: "skip" };
assert.equal(sigString("init_payment.php", p, "SECRET"), "init_payment.php;25.00;1;x;abc;SECRET"); // по алфавиту ключей, без pg_sig
assert.equal(md5(sigString("init_payment.php", p, "SECRET")).length, 32);
// пример из их документации (Merchant API → Signature)
const doc = { pg_merchant_id: "12345", pg_order_id: "order_1001", pg_amount: "100", pg_currency: "KZT", pg_description: "Order #1001", pg_salt: "a1b2c3d4" };
assert.equal(md5(sigString("init_payment.php", doc, "test_secret_key")), "b9ad75871668ca040f80f5f6b530e6ed");
assert.equal(xmlTag("<response><pg_status>ok</pg_status><pg_redirect_url><![CDATA[https://pay/x?a=1]]></pg_redirect_url></response>", "pg_redirect_url"), "https://pay/x?a=1");
assert.equal(xmlTag("<r><pg_redirect_url>https://pay/x?a=1&amp;lang=ru</pg_redirect_url></r>", "pg_redirect_url"), "https://pay/x?a=1&lang=ru"); // так отвечает настоящий Freedom Pay
assert.equal(xmlTag("<response></response>", "pg_status"), null);
assert.match(xmlResponse({ pg_status: "ok", pg_description: "a<b" }), /<pg_description>a&lt;b<\/pg_description>/);
assert.equal(chargeAmount({ total_usd: 100 }, "KGS", 87.5), "875.00"); // 10% от 8750
assert.equal(chargeAmount({ total_usd: 17 }, "KGS", 87.5), "150.00"); // 10% — 149, берём минимум
assert.equal(chargeAmount({ total_usd: 100 }, "USD", 87.5), "10.00");
// на экране и на сервере — одна сумма
for (const usd of [5, 17, 23, 41, 100, 333.33]) {
  assert.equal((bookingFeeUsd(usd, 87.5) * 87.5).toFixed(2), chargeAmount({ total_usd: usd }, "KGS", 87.5));
}
assert.equal(bookingFeeUsd(null, 87.5), null); // цена по запросу — платить нечего
assert.equal(chargeAmount({ total_usd: 17 }, "KGS", undefined), null); // нет курса — платить нельзя
assert.equal(chargeAmount({ total_usd: null }, "USD", 87.5), null);
// сумма из заявки важнее сегодняшнего курса; в долларах её нет — считаем
assert.equal(chargeAmount({ total_usd: 100, fee_kgs: 874 }, "KGS", 95), "874.00");
assert.equal(chargeAmount({ total_usd: 100, fee_kgs: 874 }, "KGS", undefined), "874.00");
assert.equal(chargeAmount({ total_usd: 100, fee_kgs: 874 }, "USD", 87.5), "10.00");
console.log("freedompay ok");
