-- Скорость при росте. 1) auth.uid() в правилах считается один раз на запрос, а не на каждую строку (условия те же).
-- 2) Индексы на связи, по которым база ищет при удалении аккаунта, сообщения и при проверке блокировок.
-- 3) my_trips() — гид и связь всех ближайших поездок одним запросом вместо my_trip на каждую бронь.
-- Откат: drop function public.my_trips(); индексы и правила можно не трогать.
alter policy tour_reviews_update on public.tour_reviews using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy tour_reviews_delete on public.tour_reviews using (user_id = (select auth.uid()));
alter policy nearby_insert on public.nearby_presence with check (user_id = (select auth.uid()));
alter policy nearby_update on public.nearby_presence using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy nearby_delete on public.nearby_presence using (user_id = (select auth.uid()));
alter policy nearby_read on public.nearby_presence
  using (user_id = (select auth.uid()) or (until > now() and (select public.nearby_visible()) and not public.nearby_blocked(user_id)));
alter policy nearby_blocks_own on public.nearby_blocks
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and blocked_id <> (select auth.uid()));
alter policy nearby_messages_read on public.nearby_messages
  using ((from_id = (select auth.uid()) or to_id = (select auth.uid())) and created_at > now() - interval '1 day');
alter policy nearby_messages_insert on public.nearby_messages with check (
  from_id = (select auth.uid()) and to_id <> (select auth.uid()) and (select public.nearby_visible())
  and exists (select 1 from public.nearby_presence p where p.user_id = nearby_messages.to_id and p.until > now())
  and not public.nearby_blocked(to_id));

create index if not exists tour_reviews_user_idx on public.tour_reviews (user_id);
create index if not exists nearby_blocks_blocked_idx on public.nearby_blocks (blocked_id);
create index if not exists booking_messages_reply_idx on public.booking_messages (reply_to) where reply_to is not null;
create index if not exists audit_log_actor_idx on public.audit_log (actor);

-- {id брони: поездка}; права и скрытие телефонов — внутри my_trip
create function public.my_trips() returns jsonb
language sql stable set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(b.id, public.my_trip(b.id)), '{}') from public.booking_requests b
  where b.user_id = (select auth.uid()) and b.status = 'confirmed' and b.date >= (now() at time zone 'Asia/Bishkek')::date;
$$;
revoke all on function public.my_trips() from public, anon;
grant execute on function public.my_trips() to authenticated;
