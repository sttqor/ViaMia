-- Сверка оплат: деньги списали, а уведомление Freedom Pay потерялось, и билет никто не открыл.
-- Раз в 15 минут функция pay-sweep спрашивает Freedom Pay о неоплаченных счетах. Счетов нет — ничего не зовём.
-- Откат: select cron.unschedule('pay-sweep'); drop function public.pay_sweep_claim(); колонку можно оставить.
alter table public.payment_attempts add column if not exists checked_at timestamptz;

-- какие счета пора проверить; отмечаем сразу, поэтому повторный вызов их не отдаёт.
-- чем старше счёт, тем реже: через 10 минут, потом через четверть его возраста; трое суток — и хватит
-- shortcut: 20 счетов за раз; пойдёт больше 80 неоплаченных счетов в час — поднять limit
create or replace function public.pay_sweep_due() returns setof uuid
language sql stable security definer set search_path to 'public' as $$
  select a.booking_id
    from public.payment_attempts a join public.booking_requests b on b.id = a.booking_id
   where b.paid_at is null and a.payment_id is not null
     and a.created_at between now() - interval '3 days' and now() - interval '10 minutes'
     and coalesce(a.checked_at, '-infinity') < now() - greatest(interval '10 minutes', (now() - a.created_at) / 4)
   order by a.checked_at nulls first, a.created_at limit 20;
$$;
revoke all on function public.pay_sweep_due() from public, anon, authenticated;

create or replace function public.pay_sweep_claim() returns table (booking_id uuid, payment_id text)
language sql security definer set search_path to 'public' as $$
  update public.payment_attempts a set checked_at = now()
   where a.booking_id in (select public.pay_sweep_due())
  returning a.booking_id, a.payment_id;
$$;
revoke all on function public.pay_sweep_claim() from public, anon, authenticated;
grant execute on function public.pay_sweep_claim() to service_role;

-- адрес — живой базы; в тестовой базе он свой, как у event_push
select cron.schedule('pay-sweep', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://wksvdvqxixyjguvbcqza.supabase.co/functions/v1/pay-sweep',
    body := '{}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 60000)
   where exists (select 1 from public.pay_sweep_due());
$$);
