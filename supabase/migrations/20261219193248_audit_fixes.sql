-- Исправления аудита 20.12.2026. Повторный запуск безопасен. Проверка — supabase/db.test.mjs (npm test).

-- 1. Агентство снова может создать тур: i18n в таблице not null, а триггер ставил null
create or replace function public.tour_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare a public.agencies;
begin
  if public.is_trusted() then
    new.published := new.status = 'published';
    if new.status = 'published' then
      new.reject_reason := null;
      new.published_once := true;
      new.approved_hash := public.tour_content_hash(new);
    end if;
    return new;
  end if;
  select * into a from public.agencies where id = new.agency_id;
  if not found or a.status = 'blocked' then raise exception 'agency not allowed'; end if;
  new.agency_name := a.name;
  if tg_op = 'INSERT' then
    new.rating := null; new.reviews := 0; new.badge := null; new.sort := 100;
    new.reject_reason := null; new.published_once := false; new.approved_hash := null;
    new.i18n := '{}'::jsonb; -- переводы ставит только админ: их не видно в проверке
    if new.status not in ('draft','review') then new.status := 'draft'; end if;
  else
    new.rating := old.rating; new.reviews := old.reviews; new.badge := old.badge; new.sort := old.sort;
    new.agency_id := old.agency_id;
    new.reject_reason := old.reject_reason;
    new.published_once := old.published_once;
    new.approved_hash := old.approved_hash;
    new.i18n := old.i18n;
    if new.status is distinct from old.status and new.status not in ('draft','review','hidden') then
      raise exception 'only admin can publish';
    end if;
    -- скрыть можно только опубликованный (снятый админом тур — rejected — так не вернуть)
    if new.status = 'hidden' and old.status not in ('published','hidden') then
      raise exception 'only published tour can be hidden';
    end if;
    if old.status = 'published' and new.status = 'published' then
      new.status := 'review';
    end if;
    if old.status = 'hidden' and new.status = 'review' and old.approved_hash is not null
       and public.tour_content_hash(new) = old.approved_hash then
      new.status := 'published';
    end if;
  end if;
  if new.status = 'review' and (tg_op = 'INSERT' or old.status is distinct from 'review') then
    new.submitted_at := now();
    new.reject_reason := null;
  end if;
  new.published := new.status = 'published';
  return new;
end $$;

-- 2. Гид удалил аккаунт: связь стирается (on delete set null), триггер её больше не возвращает
create or replace function public.guide_link_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if current_setting('viamia.claiming', true) = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := null;
  elsif new.email is distinct from old.email or new.phone is distinct from old.phone then
    new.user_id := null;
  elsif new.user_id is not null then
    new.user_id := old.user_id;
  end if;
  new.email := nullif(lower(btrim(new.email)), '');
  return new;
end $$;
update public.guides g set user_id = null
 where user_id is not null and not exists (select 1 from auth.users u where u.id = g.user_id);

-- 3. Отзыв — только после своей поездки, имя — из профиля, а не из запроса
drop policy if exists tour_reviews_insert on public.tour_reviews;
create policy tour_reviews_insert on public.tour_reviews for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.booking_requests b
               where b.tour_id = tour_reviews.tour_id and b.user_id = (select auth.uid())
                 and (b.status = 'done'
                      or (b.status = 'confirmed' and b.date < (now() at time zone 'Asia/Bishkek')::date)))
);
create or replace function public.tour_reviews_fill() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  new.user_id := auth.uid();
  new.author_name := (select nullif(left(btrim(name), 60), '') from public.profiles where id = new.user_id);
  new.updated_at := now();
  if tg_op = 'UPDATE' then new.created_at := old.created_at; new.tour_id := old.tour_id; end if;
  return new;
end $$;

-- 4. Заявка на тур без кабинета (agency_id null): админ ведёт её как агентство — статус, чат, уведомления
drop policy if exists booking_update_admin on public.booking_requests;
create policy booking_update_admin on public.booking_requests for update to authenticated
  using (agency_id is null and public.is_admin())
  with check (agency_id is null and public.is_admin());

create or replace function public.message_fill() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare b public.booking_requests;
begin
  select * into b from public.booking_requests where id = new.booking_id;
  if not found then raise exception 'no booking'; end if;
  if b.status not in ('pending','confirmed','done') then raise exception 'chat closed'; end if;
  new.sender_id := auth.uid();
  -- coalesce: гида или агентства у брони может не быть, а null in (…) даёт null
  new.from_agency := coalesce(b.agency_id in (select public.my_live_agencies()), false)
                  or (b.agency_id is null and b.user_id is distinct from auth.uid() and public.is_admin());
  new.from_guide := not new.from_agency and coalesce(b.guide_id in (select public.my_guide_ids()), false);
  new.from_agency := new.from_agency or new.from_guide;
  if not new.from_agency and b.user_id is distinct from auth.uid() then raise exception 'not your booking'; end if;
  if new.reply_to is not null and not exists (
    select 1 from public.booking_messages m where m.id = new.reply_to and m.booking_id = new.booking_id) then
    new.reply_to := null;
  end if;
  new.created_at := now();
  new.edited_at := null;
  new.deleted_at := null;
  new.reactions := '{}'::jsonb;
  new.body := btrim(new.body);
  return new;
end $$;

create or replace function public.mark_chat_read(p_booking uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  update public.booking_requests set tourist_read_at = now()
   where id = p_booking and user_id = auth.uid();
  update public.booking_requests set agency_read_at = now()
   where id = p_booking and (agency_id in (select public.my_live_agencies())
                          or guide_id in (select public.my_guide_ids())
                          or (agency_id is null and user_id is distinct from auth.uid() and public.is_admin()));
end $$;

create or replace function public.message_notify() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare b public.booking_requests; gu uuid;
begin
  select * into b from public.booking_requests where id = new.booking_id;
  if new.from_agency then
    if b.user_id is not null then
      insert into public.booking_events (booking_id, to_user, kind, payload)
      values (b.id, b.user_id, 'message', jsonb_build_object('text', left(new.body, 140)));
    end if;
  else
    if b.agency_id is not null then
      insert into public.booking_events (booking_id, to_agency, kind, payload)
      values (b.id, b.agency_id, 'message', jsonb_build_object('text', left(new.body, 140), 'name', b.name));
    else
      insert into public.booking_events (booking_id, to_user, kind, payload)
      select b.id, ad.user_id, 'guide_message', jsonb_build_object('text', left(new.body, 140), 'name', b.name)
        from public.admins ad where ad.user_id is distinct from new.sender_id;
    end if;
    select user_id into gu from public.guides where id = b.guide_id and active and user_id is not null;
    if gu is not null then
      insert into public.booking_events (booking_id, to_user, kind, payload)
      values (b.id, gu, 'guide_message', jsonb_build_object('text', left(new.body, 140), 'name', b.name));
    end if;
  end if;
  return new;
end $$;

-- 5. Удалили или изменили сообщение — то же с его копией в колокольчике.
--    Событие создаёт триггер в той же транзакции, поэтому created_at у них одинаковый.
create or replace function public.edit_booking_message(p_id uuid, p_body text) returns public.booking_messages
language plpgsql security definer set search_path to 'public' as $$
declare r public.booking_messages;
begin
  update public.booking_messages m set body = btrim(p_body), edited_at = now()
   where m.id = p_id and m.sender_id = auth.uid() and m.deleted_at is null
     and exists (select 1 from public.booking_requests b where b.id = m.booking_id and b.status in ('pending','confirmed','done'))
  returning * into r;
  if not found then raise exception 'cannot edit'; end if;
  update public.booking_events set payload = payload || jsonb_build_object('text', left(r.body, 140))
   where booking_id = r.booking_id and created_at = r.created_at and kind in ('message', 'guide_message');
  return r;
end $$;

create or replace function public.delete_booking_message(p_id uuid) returns public.booking_messages
language plpgsql security definer set search_path to 'public' as $$
declare r public.booking_messages;
begin
  update public.booking_messages set body = '—', deleted_at = now(), reactions = '{}'::jsonb
   where id = p_id and sender_id = auth.uid() and deleted_at is null
  returning * into r;
  if not found then raise exception 'cannot delete'; end if;
  delete from public.booking_events
   where booking_id = r.booking_id and created_at = r.created_at and kind in ('message', 'guide_message');
  return r;
end $$;

delete from public.booking_events e using public.booking_messages m
 where m.deleted_at is not null and e.booking_id = m.booking_id and e.created_at = m.created_at
   and e.kind in ('message', 'guide_message');

-- 6. my_trip: удалённые сообщения не считаются непрочитанными (счётчик в билете берётся отсюда)
create or replace function public.my_trip(p_booking uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare b public.booking_requests; g public.guides; a public.agencies; r jsonb;
begin
  select * into b from public.booking_requests where id = p_booking and user_id = auth.uid();
  if not found then return null; end if;
  r := jsonb_build_object('id', b.id, 'status', b.status, 'meet_at', b.meet_at, 'note', b.agency_note,
                          'decline_reason', b.decline_reason, 'updated_at', b.updated_at,
                          'unread', (select count(*) from public.booking_messages m
                                      where m.booking_id = b.id and m.from_agency and m.deleted_at is null
                                        and m.created_at > coalesce(b.tourist_read_at, 'epoch')));
  if b.status in ('confirmed','done') then
    select * into a from public.agencies where id = b.agency_id;
    if found then
      r := r || jsonb_build_object('agency', jsonb_build_object('name', a.name, 'phone', a.phone, 'telegram', a.telegram));
    end if;
    select * into g from public.guides where id = b.guide_id;
    if found then
      r := r || jsonb_build_object('guide', jsonb_build_object('name', g.name, 'photo_url', g.photo_url, 'langs', g.langs,
                                                              'phone', case when g.show_phone then g.phone end));
    end if;
  end if;
  return r;
end $$;
