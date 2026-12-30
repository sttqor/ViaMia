-- Города у агентств и туров. Нынешние туры и агентства — Ош, повторной проверки не будет.
-- Откат (пути туров пропадут — сначала выгрузить):
--   drop trigger agency_city_guard on public.agencies; drop trigger tour_city_guard on public.tours;
--   drop function public.agency_city_guard(), public.tour_city_guard();
--   вернуть tour_content_hash и политику tours_read из schema.sql, booking_fill — из 20261227090000_audit_rest.sql;
--   alter table public.tours drop column city_id; alter table public.tours drop column regions;
--   alter table public.agencies drop column service_regions, drop column city_id;

-- 1. Агентство: базовый город и города, где работает. Новый город добавляет само.
alter table public.agencies
  add column city_id text not null default 'osh' references public.cities(id),
  add column service_regions text[] not null default '{osh}';
grant update (city_id, service_regions) on public.agencies to authenticated;

-- 2. Тур: весь путь по порядку, первый — старт. Виден во всех городах пути.
alter table public.tours add column regions text[] not null default '{osh}'; -- нынешние
alter table public.tours alter column regions set default '{}'; -- новые из старых версий: город ставит триггер
alter table public.tours add column city_id text generated always as (regions[1]) stored not null references public.cities(id);

create function public.agency_city_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.path_ok(new.service_regions) or not coalesce(new.city_id = any(new.service_regions), false)
     or exists (select 1 from public.cities where id = any(new.service_regions) and kind <> 'city') then
    raise exception 'bad_regions';
  end if;
  if not public.is_trusted() and exists (
    select 1 from public.cities c where c.id = any(new.service_regions) and c.status = 'off'
       and (tg_op = 'INSERT' or c.id <> all(old.service_regions))) then
    raise exception 'city_closed';
  end if;
  if tg_op = 'UPDATE' and exists (
    select 1 from public.tours t where t.agency_id = new.id and t.status in ('published','review')
       and t.city_id = any(old.service_regions) and t.city_id <> all(new.service_regions)) then
    raise exception 'city_has_tours';
  end if;
  return new;
end $$;
create trigger agency_city_guard before insert or update of city_id, service_regions on public.agencies
  for each row execute function public.agency_city_guard();

-- Имя раньше tour_guard по алфавиту: путь должен встать до подсчёта хэша.
-- Город проверяем при смене пути и отправке на проверку: скрыть или отклонить тур можно и в закрытом городе.
create function public.tour_city_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare a public.agencies;
begin
  select * into a from public.agencies
   where id = case when tg_op = 'UPDATE' then old.agency_id else new.agency_id end
     for share; -- агентство не уберёт город в ту же секунду
  if tg_op = 'INSERT' and coalesce(cardinality(new.regions), 0) = 0 then
    new.regions := array[coalesce(a.city_id, 'osh')];
  end if;
  if tg_op = 'UPDATE' and new.regions is not distinct from old.regions
     and not (new.status = 'review' and old.status <> 'review') then
    return new;
  end if;
  if not public.path_ok(new.regions) then raise exception 'bad_regions'; end if;
  if not public.is_trusted() then
    if new.regions[1] <> all(a.service_regions) then raise exception 'agency_city'; end if;
    if exists (select 1 from public.cities where id = new.regions[1] and status = 'off') then raise exception 'city_closed'; end if;
  end if;
  return new;
end $$;
create trigger tour_city_guard before insert or update on public.tours
  for each row execute function public.tour_city_guard();
revoke all on function public.agency_city_guard(), public.tour_city_guard() from public, anon, authenticated;

-- путь входит в хэш: скрыть тур, сменить город и вернуть без проверки нельзя.
-- У ошских хэш прежний, иначе скрытые одобренные туры ушли бы на проверку заново
create or replace function public.tour_content_hash(t public.tours) returns text
language sql immutable set search_path to 'public' as $$
  select md5((jsonb_build_array(t.title, t.description, t.price, t.images, t.place, t.type, t.category,
    t.duration, t.meeting, t.highlights, t.includes, t.lat, t.lng, t.i18n, t.langs, t.group_size,
    t.free_cancel, t.itinerary)
    || case when t.regions = '{osh}' then '[]'::jsonb else jsonb_build_array(t.regions) end)::text);
$$;

-- 3. Закрытый город закрыт и на сервере: тура нет в каталоге, забронировать его нельзя.
--    Свои брони, свои туры и модерация — как раньше.
alter policy tours_read on public.tours using (
  (published and public.path_open(regions)
    and (agency_id is null or agency_id in (select public.approved_agency_ids())))
  or agency_id in (select a.id from public.agencies a where a.owner_user_id = (select auth.uid()))
  or exists (select 1 from public.booking_requests br where br.tour_id = tours.id and br.user_id = (select auth.uid()))
  or public.is_admin());

create or replace function public.booking_fill() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare t public.tours; today date := (now() at time zone 'Asia/Bishkek')::date;
begin
  select tr.* into t from public.tours tr
   where tr.id = new.tour_id and tr.published and public.path_open(tr.regions)
     and (tr.agency_id is null
          or exists (select 1 from public.agencies a where a.id = tr.agency_id and a.status = 'approved'));
  if not found then
    raise exception 'tour not available';
  end if;
  -- старые версии сумму не присылают
  if new.total_usd is not null and new.total_usd is distinct from t.price * new.guests then
    raise exception 'price_changed';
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
  if new.date < today or new.date > today + 365 then
    raise exception 'bad date';
  end if;
  return new;
end $$;
