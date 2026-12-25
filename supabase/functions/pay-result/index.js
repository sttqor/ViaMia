// Ответ Freedom Pay об оплате (pg_result_url). Вызывает их сервер, не турист — без проверки JWT
// (deploy с --no-verify-jwt). Доверяем только подписи pg_sig. Повторный вызов безопасен: оплату пишем один раз.
// Оплачено → заявка у агентства помечается, агентству и туристу уходит событие (колокольчик).
// Деньги списаны, а засчитать их нельзя (бронь не активна, оплатили дважды, не та сумма) → событие refund админам:
// возврат — руками в кабинете Freedom Pay (вкладка «Оплаты» в модерации).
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
    return new Response("bad signature", { status: 403 }); // без нашей подписи: чужому запросу её не даём
  }
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  // в боевом режиме тестовая карта бронь не оплачивает
  if (params.pg_testing_mode === "1" && env("FREEDOMPAY_TESTING") !== "1") {
    console.error("Freedom Pay: test payment in live mode", params.pg_order_id, params.pg_payment_id);
    return reply("rejected", "test payment");
  }
  const dbError = (what, error) => {
    console.error(`Freedom Pay: ${what}`, params.pg_order_id, params.pg_payment_id, error.message);
    return new Response("db_error", { status: 500 });
  };
  if (params.pg_result === "2") return reply("ok", "not finished"); // ещё платит — счёт остаётся в силе
  // неуспешная оплата: бронь не меняем, счёт больше не действует — следующее нажатие выставит новый.
  // Поздний отказ по прежнему счёту новый не трогает
  if (params.pg_result !== "1") {
    const { data: a, error } = await admin
      .from("payment_attempts")
      .select("payment_id, created_at")
      .eq("booking_id", params.pg_order_id)
      .maybeSingle();
    if (error) return dbError("attempt not read", error);
    if (a && (!a.payment_id || a.payment_id === params.pg_payment_id)) {
      const { error: dropError } = await admin
        .from("payment_attempts")
        .delete()
        .eq("booking_id", params.pg_order_id)
        .eq("created_at", a.created_at);
      if (dropError) return dbError("attempt not dropped", dropError);
    }
    return reply("ok", "not paid");
  }
  return settle({ env, params, admin, reply, dbError });
});

async function settle(ctx, tries = 3) {
  const { env, params, admin, reply, dbError } = ctx;
  // сбой базы — 500, а не «нет такого заказа» и не «оплачено»: Freedom Pay должен прислать уведомление ещё раз
  const { data: b, error: readError } = await admin
    .from("booking_requests")
    .select("id, code, user_id, agency_id, date, status, total_usd, paid_at, payment_id, tour:tours(title)")
    .eq("id", params.pg_order_id)
    .maybeSingle();
  if (readError) return dbError("booking not read", readError);
  if (!b) {
    console.error("Freedom Pay: paid for unknown order", params.pg_order_id, params.pg_payment_id);
    return reply("rejected", "unknown order");
  }
  // отказ разрешён (pg_can_reject=1) — Freedom Pay вернёт деньги сам; иначе вернуть их может только человек
  const canReject = params.pg_can_reject === "1";
  const askRefund = async (why) => {
    console.error("Freedom Pay: refund by hand", why, b.id, b.status, params.pg_payment_id);
    const { data: admins, error } = await admin.from("admins").select("user_id");
    if (error) return error;
    const payload = {
      tour: b.tour?.title,
      date: b.date,
      code: b.code,
      why,
      amount: params.pg_amount,
      currency: params.pg_currency,
      payment: params.pg_payment_id,
    };
    if (!admins.length) return null;
    const events = admins.map((a) => ({ booking_id: b.id, to_user: a.user_id, kind: "refund", payload }));
    const { error: insertError } = await admin.from("booking_events").insert(events);
    return insertError?.code === "23505" ? null : insertError; // об этом платеже админы уже знают
  };
  if (b.paid_at) {
    // повтор уведомления — всё в порядке; другой платёж за ту же бронь — отказ, а если уже списан — ручной возврат
    if (String(b.payment_id) === String(params.pg_payment_id)) return reply("ok", "already paid");
    if (canReject) return reply("rejected", "already paid");
    const error = await askRefund("twice");
    if (error) return dbError("admin not notified", error);
    return reply("ok", "already paid");
  }
  // пока турист был на странице оплаты, бронь отменили или она сгорела
  const active = b.status === "confirmed";
  if (!active && canReject) return reply("rejected", "booking not active");

  // сумма должна совпасть с выставленной в счёте; счёта нет (просрочен, заменён) — считаем по сегодняшнему курсу
  const { data: attempt, error: attemptError } = await admin
    .from("payment_attempts")
    .select("amount, currency")
    .eq("booking_id", b.id)
    .maybeSingle();
  if (attemptError) return dbError("attempt not read", attemptError);
  const expected =
    attempt?.currency === params.pg_currency
      ? Number(attempt.amount)
      : Number(chargeAmount(b.total_usd, params.pg_currency, env("USD_TO_KGS")));
  if (!(expected > 0) || Math.abs(Number(params.pg_amount) - expected) > expected * 0.01) {
    console.error("Freedom Pay amount mismatch", params.pg_order_id, params.pg_amount, expected);
    if (canReject) return reply("rejected", "amount mismatch");
    const error = await askRefund("amount");
    if (error) return dbError("admin not notified", error);
    return reply("ok", "amount mismatch");
  }
  // до записи оплаты: не дошло до админа — Freedom Pay пришлёт уведомление ещё раз
  if (!active) {
    const error = await askRefund("inactive");
    if (error) return dbError("admin not notified", error);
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
    .eq("status", b.status) // и бронь не успели отменить
    .select("id");
  if (writeError) return dbError("payment not saved", writeError);
  // пока считали, бронь оплатили или отменили — разбираем заново: может понадобиться возврат
  if (!updated.length) return tries > 1 ? settle(ctx, tries - 1) : dbError("booking keeps changing", new Error("retry"));
  if (active) {
    const payload = { tour: b.tour?.title, date: b.date };
    const events = [];
    if (b.agency_id) events.push({ booking_id: b.id, to_agency: b.agency_id, kind: "paid", payload });
    if (b.user_id) events.push({ booking_id: b.id, to_user: b.user_id, kind: "paid", payload });
    const { error: eventError } = events.length ? await admin.from("booking_events").insert(events) : {};
    if (eventError) console.error("Freedom Pay: paid, but nobody notified", b.id, eventError.message);
  }
  return reply("ok", "paid");
}
