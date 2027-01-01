// Сверка оплат: по счетам, которые выставлены, а бронь не оплачена, спросить Freedom Pay, не прошли ли деньги.
// Зовёт база раз в 15 минут (cron pay-sweep, supabase/migrations/20270102140000_pay_sweep.sql), пока есть что сверять.
// Секрета нет: счёт «забирается» в базе (pay_sweep_claim) и раньше своего срока второй раз не отдаётся.
// Оплачен — дальше всё решает pay-result: бронь отмечается, а если засчитать нельзя — событие refund админам.
// Деплой — без проверки JWT (verify_jwt = false).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { settleLost } from "../_shared/settle-lost.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async () => {
  const env = (k, d) => Deno.env.get(k) ?? d;
  const merchant = env("FREEDOMPAY_MERCHANT_ID");
  const secret = env("FREEDOMPAY_SECRET");
  if (!merchant || !secret) return json({ error: "payments_off" }, 503);
  const url = env("SUPABASE_URL");
  const { data, error } = await createClient(url, env("SUPABASE_SERVICE_ROLE_KEY")).rpc("pay_sweep_claim");
  if (error) {
    console.error("pay-sweep", error.message);
    return json({ error: "db_error" }, 500);
  }
  let settled = 0;
  // по одному: за раз их не больше 20, спешить некуда
  for (const a of data) if ((await settleLost(env, { merchant, secret, url, bookingId: a.booking_id, paymentId: a.payment_id })) === "settled") settled += 1;
  return json({ checked: data.length, settled });
});
