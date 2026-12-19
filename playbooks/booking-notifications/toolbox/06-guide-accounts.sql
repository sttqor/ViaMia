-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- Вход для гидов (08.12.2026). Повторный запуск безопасен.
-- Агентство вписывает гиду почту или телефон → гид входит с ними → claim_guide() привязывает
-- его аккаунт к карточке гида. Гид видит только брони, где он назначен, и пишет туристу в их чат.

alter table public.guides
  add column if not exists email text,
  add column if not exists user_id uuid references auth.users (id) on delete set null;
create index if not exists guides_user_idx on public.guides (user_id);

-- привязку ставит только claim_guide(): агентство не может вписать чужой user_id;
-- сменили почту или телефон — привязка сбрасывается (новое приглашение)
create or replace function public.guide_link_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('viamia.claiming', true) = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := null;
  elsif new.email is distinct from old.email or new.phone is distinct from old.phone then
    new.user_id := null;
  else
    new.user_id := old.user_id;
  end if;
  new.email := nullif(lower(btrim(new.email)), '');
  return new;
end $$;
drop trigger if exists guide_link_guard on public.guides;
create trigger guide_link_guard before insert or update on public.guides
  for each row execute function public.guide_link_guard();

-- карточки гида этого аккаунта (агентство не заблокировано, гид активен)
create or replace function public.my_guide_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select g.id from public.guides g join public.agencies a on a.id = g.agency_id
   where g.user_id = auth.uid() and g.active and a.status <> 'blocked';
$$;
revoke all on function public.my_guide_ids() from public, anon;
grant execute on function public.my_guide_ids() to authenticated;

-- вход: привязать карточки гида с такой же почтой или телефоном. Возвращает, сколько привязано.
create or replace function public.claim_guide() returns int
language plpgsql security definer set search_path = public as $$
declare u auth.users; n int;
begin
  select * into u from auth.users where id = auth.uid();
  if not found then return 0; end if;
  perform set_config('viamia.claiming', '1', true);
  update public.guides set user_id = u.id
   where user_id is null
     and ((u.email is not null and email = lower(u.email))
       or (u.phone is not null and u.phone <> '' and regexp_replace(coalesce(phone, ''), '\D', '', 'g') = regexp_replace(u.phone, '\D', '', 'g')));
  get diagnostics n = row_count;
  perform set_config('viamia.claiming', '', true);
  return n;
end $$;
revoke all on function public.claim_guide() from public, anon;
grant execute on function public.claim_guide() to authenticated;

-- гид читает свою карточку и брони, где он назначен
drop policy if exists guides_self on public.guides;
create policy guides_self on public.guides for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists booking_read_guide on public.booking_requests;
create policy booking_read_guide on public.booking_requests for select to authenticated
  using (guide_id in (select public.my_guide_ids()));

-- чат: гид брони читает и пишет; его сообщения — со стороны агентства
create or replace function public.can_see_booking(p_booking uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.booking_requests b
     where b.id = p_booking
       and (b.user_id = auth.uid()
            or b.agency_id in (select public.my_live_agencies())
            or b.guide_id in (select public.my_guide_ids())
            or public.is_admin()));
$$;

create or replace function public.message_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare b public.booking_requests;
begin
  select * into b from public.booking_requests where id = new.booking_id;
  if not found then raise exception 'no booking'; end if;
  if b.status not in ('pending','confirmed','done') then raise exception 'chat closed'; end if;
  new.sender_id := auth.uid();
  new.from_agency := b.agency_id in (select public.my_live_agencies())
                  or b.guide_id in (select public.my_guide_ids());
  if not new.from_agency and b.user_id is distinct from auth.uid() then raise exception 'not your booking'; end if;
  new.created_at := now();
  new.body := btrim(new.body);
  return new;
end $$;

create or replace function public.mark_chat_read(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.booking_requests set tourist_read_at = now()
   where id = p_booking and user_id = auth.uid();
  update public.booking_requests set agency_read_at = now()
   where id = p_booking and (agency_id in (select public.my_live_agencies())
                          or guide_id in (select public.my_guide_ids()));
end $$;

-- кто писал со стороны агентства: гид или само агентство (турист видит подпись «Гид»)
alter table public.booking_messages add column if not exists from_guide boolean not null default false;
create or replace function public.message_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare b public.booking_requests;
begin
  select * into b from public.booking_requests where id = new.booking_id;
  if not found then raise exception 'no booking'; end if;
  if b.status not in ('pending','confirmed','done') then raise exception 'chat closed'; end if;
  new.sender_id := auth.uid();
  new.from_guide := b.guide_id in (select public.my_guide_ids())
                and b.agency_id not in (select public.my_live_agencies());
  new.from_agency := new.from_guide or b.agency_id in (select public.my_live_agencies());
  if not new.from_agency and b.user_id is distinct from auth.uid() then raise exception 'not your booking'; end if;
  new.created_at := now();
  new.body := btrim(new.body);
  return new;
end $$;

-- ── уведомления гиду (колокольчик + push через booking_events → push-send) ──
-- назначили на подтверждённую бронь или поменяли время встречи → «assigned»
create or replace function public.guide_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare gu uuid; t text;
begin
  if new.status <> 'confirmed' or new.guide_id is null then return new; end if;
  if new.guide_id is not distinct from old.guide_id and old.status = 'confirmed'
     and new.meet_at is not distinct from old.meet_at then return new; end if;
  select user_id into gu from public.guides where id = new.guide_id and active and user_id is not null;
  if gu is null then return new; end if;
  select title into t from public.tours where id = new.tour_id;
  insert into public.booking_events (booking_id, to_user, kind, payload)
  values (new.id, gu, 'assigned', jsonb_build_object('tour', t, 'date', new.date,
          'time', to_char(new.meet_at at time zone 'Asia/Bishkek', 'HH24:MI'), 'guests', new.guests));
  return new;
end $$;
drop trigger if exists guide_notify on public.booking_requests;
create trigger guide_notify after update on public.booking_requests
  for each row execute function public.guide_notify();

-- сообщение туриста → и агентству, и гиду брони («guide_message»)
create or replace function public.message_notify() returns trigger
language plpgsql security definer set search_path = public as $$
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
    end if;
    select user_id into gu from public.guides where id = b.guide_id and active and user_id is not null;
    if gu is not null then
      insert into public.booking_events (booking_id, to_user, kind, payload)
      values (b.id, gu, 'guide_message', jsonb_build_object('text', left(new.body, 140), 'name', b.name));
    end if;
  end if;
  return new;
end $$;

-- фото гида — из его профиля: поменял фото у себя → карточка гида у агентства и билет туриста
-- показывают его. Убрал фото в профиле — остаётся фото, которое загрузило агентство.
create or replace function public.guide_photo_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.avatar_url is not null and new.avatar_url is distinct from old.avatar_url then
    update public.guides set photo_url = new.avatar_url where user_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists guide_photo_sync on public.profiles;
create trigger guide_photo_sync after update of avatar_url on public.profiles
  for each row execute function public.guide_photo_sync();

-- при первом входе гида: фото из профиля, если оно уже есть
create or replace function public.claim_guide() returns int
language plpgsql security definer set search_path = public as $$
declare u auth.users; n int; av text;
begin
  select * into u from auth.users where id = auth.uid();
  if not found then return 0; end if;
  select avatar_url into av from public.profiles where id = u.id;
  perform set_config('viamia.claiming', '1', true);
  update public.guides set user_id = u.id, photo_url = coalesce(av, photo_url)
   where user_id is null
     and ((u.email is not null and email = lower(u.email))
       or (u.phone is not null and u.phone <> '' and regexp_replace(coalesce(phone, ''), '\D', '', 'g') = regexp_replace(u.phone, '\D', '', 'g')));
  get diagnostics n = row_count;
  perform set_config('viamia.claiming', '', true);
  return n;
end $$;
