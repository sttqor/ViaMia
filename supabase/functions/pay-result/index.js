// Ответ Freedom Pay об оплате (pg_result_url). Вызывает их сервер, не турист — без проверки JWT
// (deploy с --no-verify-jwt). Доверяем только подписи pg_sig. Повторный вызов безопасен: оплату пишем один раз.
// Оплачено → заявка у агентства помечается, агентству и туристу уходит событие (колокольчик).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { chargeAmount, randomSalt, sigString, xmlResponse } from "../_shared/freedompay.js";
import { md5 } from "../_shared/md5.js";

const SCRIPT = "pay-result"; // последний кусок адреса pg_result_url — участвует в подписи

Deno.serve(async (req) => {
  const env = (k, d) => Deno.env.get(k) ?? d;
  const secret = env("FREEDOMPAY_SECRET");
  const reply = async (status, description) => {
    const p = { pg_status: status, pg_description: description, pg_salt: randomSalt() };
    p.pg_sig = await md5(sigString(SCRIPT, p, secret));
    return new Response(xmlResponse(p), { headers: { "Content-Type": "application/xml" } });
  };
  if (!secret) return new Response("payments_off", { status: 503 });

  // поля приходят формой (POST) или в адресе (GET)
  const params =
    req.method === "POST"
      ? Object.fromEntries(new URLSearchParams(await req.text()))
      : Object.fromEntries(new URL(req.url).searchParams);
  if (!params.pg_sig || (await md5(sigString(SCRIPT, params, secret))) !== params.pg_sig) {
    return reply("rejected", "bad signature");
  }
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  // неуспешная оплата: бронь не меняем, счёт больше не действует — следующее нажатие выставит новый
  if (params.pg_result !== "1") {
    await admin.from("payment_attempts").delete().eq("booking_id", params.pg_order_id);
    return reply("ok", "not paid");
  }
  // сбой базы — 500, а не «нет такого заказа» и не «оплачено»: Freedom Pay должен прислать уведомление ещё раз
  const { data: b, error: readError } = await admin
    .from("booking_requests")
    .select("id, user_id, agency_id, date, status, total_usd, paid_at, payment_id, tour:tours(title)")
    .eq("id", params.pg_order_id)
    .maybeSingle();
  if (readError) {
    console.error("Freedom Pay: booking not read", params.pg_order_id, readError.message);
    return new Response("db_error", { status: 500 });
  }
  if (!b) return reply("rejected", "unknown order");
  if (b.paid_at) {
    // повтор уведомления — всё в порядке; другой платёж за ту же бронь — отказ, а если уже списан — ручной возврат
    if (String(b.payment_id) === String(params.pg_payment_id)) return reply("ok", "already paid");
    if (params.pg_can_reject === "1") return reply("rejected", "already paid");
    console.error("Freedom Pay: paid twice, refund by hand", b.id, params.pg_payment_id);
    return reply("ok", "already paid");
  }
  // пока турист был на странице оплаты, бронь отменили или она сгорела: если Freedom Pay разрешает
  // отказ (pg_can_reject=1) — отказываем, деньги не спишутся; иначе пишем оплату и громко логируем для ручного возврата
  if (b.status !== "confirmed") {
    if (params.pg_can_reject === "1") return reply("rejected", "booking not active");
    console.error("Freedom Pay: paid for inactive booking, refund by hand", b.id, b.status);
  }

  // сумма должна совпасть с выставленной в счёте; счёта нет (просрочен, заменён) — считаем по сегодняшнему курсу
  const { data: attempt, error: attemptError } = await admin
    .from("payment_attempts")
    .select("amount, currency")
    .eq("booking_id", b.id)
    .maybeSingle();
  if (attemptError) {
    console.error("Freedom Pay: attempt not read", b.id, attemptError.message);
    return new Response("db_error", { status: 500 });
  }
  const expected =
    attempt?.currency === params.pg_currency
      ? Number(attempt.amount)
      : Number(chargeAmount(b.total_usd, params.pg_currency, env("USD_TO_KGS")));
  if (!(expected > 0) || Math.abs(Number(params.pg_amount) - expected) > expected * 0.01) {
    console.error("Freedom Pay amount mismatch", params.pg_order_id, params.pg_amount, expected);
    return reply("rejected", "amount mismatch");
  }

  const { data: updated, error: writeError } = await admin
    .from("booking_requests")
    .update({
      paid_at: new Date().toISOString(),
      paid_amount: Number(params.pg_amount),
      paid_currency: params.pg_currency,
      payment_id: params.pg_payment_id,
    })
    .eq("id", b.id)
    .is("paid_at", null) // гонка двух уведомлений — пишет только первое
    .select("id");
  if (writeError) {
    console.error("Freedom Pay: payment not saved", b.id, params.pg_payment_id, writeError.message);
    return new Response("db_error", { status: 500 });
  }
  if (updated?.length) {
    const payload = { tour: b.tour?.title, date: b.date };
    const events = [];
    if (b.agency_id) events.push({ booking_id: b.id, to_agency: b.agency_id, kind: "paid", payload });
    if (b.user_id) events.push({ booking_id: b.id, to_user: b.user_id, kind: "paid", payload });
    const { error: eventError } = events.length ? await admin.from("booking_events").insert(events) : {};
    if (eventError) console.error("Freedom Pay: paid, but nobody notified", b.id, eventError.message);
  }
  return reply("ok", "paid");
});
