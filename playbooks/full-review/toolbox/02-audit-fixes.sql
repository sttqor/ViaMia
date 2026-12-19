-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- Исправления после аудита 04.12 (применено 04.12 через MCP Supabase).
-- 1) турист видит тур своей брони, даже если тур сняли с показа — иначе бронь пропадает на новом телефоне
-- 2) «туристы рядом»: старые сообщения и метки удаляются по расписанию (политика обещает удаление)
-- 3) гостю (anon) не нужны права записи в заявки и профили — RLS и так не пускает, убираем второй слой

drop policy if exists tours_read on public.tours;
create policy tours_read on public.tours for select using (
  (published and (agency_id is null or agency_id in (select id from public.agencies where status = 'approved')))
  or agency_id in (select id from public.agencies where owner_user_id = (select auth.uid()))
  or exists (select 1 from public.booking_requests br where br.tour_id = tours.id and br.user_id = (select auth.uid()))
  or public.is_admin()
);

select cron.schedule('nearby-cleanup', '7 * * * *', $$
  delete from public.nearby_messages where created_at < now() - interval '1 day';
  delete from public.nearby_presence where until < now();
$$);

revoke insert, update, delete on public.booking_requests from anon;
revoke insert, update, delete on public.profiles from anon;
