// Уведомление об оплате потерялось — узнать у Freedom Pay самим. Зовут pay-init (открыли билет) и pay-sweep (раз в 15 минут).
import { randomSalt, sigString, xmlTag } from "./freedompay.js";
import { md5 } from "./md5.js";

const STATUS_TIMEOUT_MS = 8_000;

// Спросить Freedom Pay о счёте; оплачен — передать в pay-result то же подписанное уведомление, что прислали бы они:
// все проверки (сумма, отмена, вторая оплата) остаются в одном месте. Засчитано — "settled", иначе статус счёта
// у Freedom Pay (new — карту ещё не вводили, process, success…); не ответили — null, работаем как обычно.
export async function settleLost(env, { merchant, secret, url, bookingId, paymentId }) {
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
