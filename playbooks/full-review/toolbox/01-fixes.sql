-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- Исправления P0 и P1 после полной проверки 03.12.2026 (playbooks/full-review/PLAYBOOK.md).
-- Включает 06-security.sql (п. 1–4) с доработками. Повторный запуск безопасен.

-- ── P0. Обход модерации тура ────────────────────────────────────────────
-- Раньше «скрыть с подменой текста» → «на проверку» сразу публиковало тур: сравнивали с уже
-- подменённой строкой. Теперь запоминаем отпечаток содержания, которое одобрил админ,
-- и без проверки возвращаем тур, только если содержание совпадает с одобренным.
alter table public.tours add column if not exists approved_hash text;

create or replace function public.tour_content_hash(t public.tours) returns text
language sql immutable set search_path = public as $$
  select md5(jsonb_build_array(t.title, t.description, t.price, t.images, t.place, t.type, t.category,
    t.duration, t.meeting, t.highlights, t.includes, t.lat, t.lng, t.i18n, t.langs, t.group_size,
    t.free_cancel, t.itinerary)::text);
$$;
revoke all on function public.tour_content_hash(public.tours) from public, anon, authenticated;

create or replace function public.tour_guard() returns trigger
language plpgsql security definer set search_path = public as $$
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
    new.i18n := null; -- переводы ставит только админ: их не видно в проверке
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
revoke all on function public.tour_guard() from public, anon, authenticated;

-- опубликованные сейчас — одобрены; скрытые без отпечатка вернутся только через проверку
update public.tours set approved_hash = public.tour_content_hash(tours)
 where status = 'published' and approved_hash is null;

-- ── P1. Отмена брони — только владельцем и только неоплаченной ──────────
create or replace function public.cancel_booking(p_code text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  update public.booking_requests
     set status = 'cancelled'
   where code = p_code and user_id = auth.uid() and paid_at is null
     and status in ('pending','confirmed');
  return found;
end $$;
revoke all on function public.cancel_booking(text) from public, anon;
grant execute on function public.cancel_booking(text) to authenticated;

-- ── P1. Заявка: поля агентства не заполнить, тур без агентства не забронировать ─
create or replace function public.booking_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.tours;
begin
  select tr.* into t from public.tours tr
   where tr.id = new.tour_id and tr.published and tr.agency_id is not null
     and exists (select 1 from public.agencies a where a.id = tr.agency_id and a.status = 'approved');
  if not found then
    raise exception 'tour not available';
  end if;
  new.agency_id := t.agency_id;
  new.total_usd := t.price * new.guests;
  new.status := 'pending';
  new.created_at := now();
  new.updated_at := now();
  new.user_id := auth.uid();
  new.paid_at := null;
  new.paid_amount := null;
  new.paid_currency := null;
  new.payment_id := null;
  new.guide_id := null;
  new.meet_at := null;
  new.agency_note := null;
  new.decline_reason := null;
  new.tourist_read_at := null;
  new.agency_read_at := null;
  if new.date < current_date or new.date > current_date + 365 then
    raise exception 'bad date';
  end if;
  return new;
end $$;
revoke all on function public.booking_fill() from public, anon, authenticated;

drop policy if exists booking_insert on public.booking_requests;
create policy booking_insert on public.booking_requests for insert to authenticated
  with check (true);

-- ── P1. Заблокированное агентство теряет доступ к заявкам, чату и событиям ─
create or replace function public.my_live_agencies() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.agencies where owner_user_id = auth.uid() and status <> 'blocked';
$$;
revoke all on function public.my_live_agencies() from public, anon;
grant execute on function public.my_live_agencies() to authenticated;

drop policy if exists booking_update_agency on public.booking_requests;
create policy booking_update_agency on public.booking_requests for update to authenticated
  using (agency_id in (select public.my_live_agencies()))
  with check (agency_id in (select public.my_live_agencies()));

drop policy if exists booking_read_agency on public.booking_requests;
create policy booking_read_agency on public.booking_requests for select to authenticated
  using (agency_id in (select public.my_live_agencies()));

drop policy if exists events_read on public.booking_events;
create policy events_read on public.booking_events for select to authenticated
  using (to_user = (select auth.uid()) or to_agency in (select public.my_live_agencies()));

drop policy if exists guides_own on public.guides;
create policy guides_own on public.guides for all to authenticated
  using (agency_id in (select public.my_live_agencies()))
  with check (agency_id in (select public.my_live_agencies()));

create or replace function public.can_see_booking(p_booking uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.booking_requests b
     where b.id = p_booking
       and (b.user_id = auth.uid()
            or b.agency_id in (select public.my_live_agencies())
            or public.is_admin()));
$$;
revoke all on function public.can_see_booking(uuid) from public, anon;
grant execute on function public.can_see_booking(uuid) to authenticated;

create or replace function public.message_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare b public.booking_requests;
begin
  select * into b from public.booking_requests where id = new.booking_id;
  if not found then raise exception 'no booking'; end if;
  if b.status not in ('pending','confirmed','done') then raise exception 'chat closed'; end if;
  new.sender_id := auth.uid();
  new.from_agency := b.agency_id in (select public.my_live_agencies());
  if not new.from_agency and b.user_id is distinct from auth.uid() then raise exception 'not your booking'; end if;
  new.created_at := now();
  new.body := btrim(new.body);
  return new;
end $$;
revoke all on function public.message_fill() from public, anon, authenticated;

create or replace function public.mark_chat_read(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.booking_requests set tourist_read_at = now()
   where id = p_booking and user_id = auth.uid();
  update public.booking_requests set agency_read_at = now()
   where id = p_booking and agency_id in (select public.my_live_agencies());
end $$;

create or replace function public.mark_events_read() returns void
language sql security definer set search_path = public as $$
  update public.booking_events set read_at = now()
   where read_at is null
     and (to_user = auth.uid() or to_agency in (select public.my_live_agencies()));
$$;

-- ── P1. Смена названия или логотипа снимает метку «проверено» ──────────
-- Туры не прячем (status остаётся approved), админ видит агентство в «на проверку» и подтверждает.
-- Смена юр. данных — как раньше: снова pending.
create or replace function public.agency_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted() then
    new.verified := new.status = 'approved';
    if tg_op = 'INSERT' or new.status is distinct from old.status then new.reviewed_at := now(); end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.verified := false;
    new.reject_reason := null;
    new.reviewed_at := null;
    return new;
  end if;
  if old.status = 'blocked' then raise exception 'agency blocked'; end if;
  new.status := old.status;
  new.verified := old.verified;
  new.reject_reason := old.reject_reason;
  new.reviewed_at := old.reviewed_at;
  new.owner_user_id := old.owner_user_id;
  if old.status = 'rejected'
     or row(new.legal_name, new.inn, new.license_no, new.doc_paths)
        is distinct from row(old.legal_name, old.inn, old.license_no, old.doc_paths) then
    new.status := 'pending';
    new.verified := false;
    new.reject_reason := null;
  elsif row(new.name, new.logo_url) is distinct from row(old.name, old.logo_url) then
    new.verified := false;
  end if;
  return new;
end $$;
revoke all on function public.agency_guard() from public, anon, authenticated;
