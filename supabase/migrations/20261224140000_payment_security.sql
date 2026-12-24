-- Исправления после проверки безопасности оплаты 24.12.2026. Повторный запуск безопасен. Проверка — supabase/db.test.mjs (npm test).
-- Применить до выкладки pay-result.

-- 1. Одна просьба о возврате на платёж: Freedom Pay повторяет уведомления
create unique index if not exists booking_events_refund_once
  on public.booking_events (to_user, (payload ->> 'payment')) where kind = 'refund';

-- 2. Админ отмечает «деньги вернули» — отметку видят все админы, второй раз не вернут
create or replace function public.admin_refund_done(p_payment text) returns boolean
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  update public.booking_events set payload = payload || jsonb_build_object('done', now())
   where kind = 'refund' and payload ->> 'payment' = p_payment and not payload ? 'done';
  return found;
end $$;
revoke all on function public.admin_refund_done(text) from public, anon;
grant execute on function public.admin_refund_done(text) to authenticated;

-- 3. Аккаунт с оплаченной поездкой впереди не удаляется: пропали бы билет и связь с агентством
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.agencies where owner_user_id = uid) then raise exception 'agency_owner'; end if;
  if exists (select 1 from public.admins where user_id = uid) then raise exception 'admin'; end if;
  if exists (select 1 from public.booking_requests where user_id = uid and status = 'confirmed' and paid_at is not null
                and date >= (now() at time zone 'Asia/Bishkek')::date) then raise exception 'paid_booking'; end if;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
