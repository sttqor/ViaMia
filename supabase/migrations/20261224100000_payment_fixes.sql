-- Исправления оплаты после ревью 24.12.2026. Повторный запуск безопасен. Проверка — supabase/db.test.mjs (npm test).
-- Применить до выкладки pay-init и pay-result.

-- 1. Номер платежа Freedom Pay: поздний отказ по прежнему счёту не стирает новый
alter table public.payment_attempts add column if not exists payment_id text;

-- 2. Оплаченную бронь (в том числе агентства) отменяет админ — после возврата денег в кабинете Freedom Pay.
--    Агентству пишет booking_notify, туристу — здесь; если админ и есть владелец агентства, туриста уведомил booking_notify.
create or replace function public.admin_cancel_paid(p_booking uuid) returns boolean
language plpgsql security definer set search_path to 'public' as $$
declare b public.booking_requests;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  update public.booking_requests set status = 'cancelled'
   where id = p_booking and status = 'confirmed' and paid_at is not null
  returning * into b;
  if not found then return false; end if;
  if b.user_id is not null and auth.uid() is distinct from (select owner_user_id from public.agencies where id = b.agency_id) then
    insert into public.booking_events (booking_id, to_user, kind, payload)
    select b.id, b.user_id, 'cancelled', jsonb_build_object('tour', t.title, 'date', b.date) from public.tours t where t.id = b.tour_id;
  end if;
  return true;
end $$;
revoke all on function public.admin_cancel_paid(uuid) from public, anon;
grant execute on function public.admin_cancel_paid(uuid) to authenticated;
