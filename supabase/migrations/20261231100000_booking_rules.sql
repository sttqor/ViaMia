-- Бронь: переходы статуса для всех (и для админа), гид обязателен и не занят, лимит мест, снимок курса и платы за бронь.
-- Имена статусов прежние (declined = отклонена, done = состоялась): их знают установленные версии приложения.
-- Проверка — supabase/db.test.mjs. Откат: booking_guard — из 20261222090000, booking_fill — из 20261229110000,
--   drop trigger guide_delete_guard on public.guides; колонки можно оставить.

-- 1. Снимок на момент заявки. Курс: Supabase → Table editor → app_config.usd_to_kgs, обновлять вместе с секретом USD_TO_KGS
alter table public.app_config add column if not exists usd_to_kgs numeric not null default 87.4 check (usd_to_kgs > 0);
alter table public.booking_requests
  add column if not exists currency text not null default 'USD',
  add column if not exists usd_to_kgs numeric,
  add column if not exists fee_kgs numeric,
  -- выводятся из отметки об оплате: два независимых поля могли бы разойтись
  add column if not exists payment_status text generated always as (case when paid_at is null then 'none' else 'paid' end) stored,
  add column if not exists payment_ref text generated always as (payment_id) stored;

-- 2. «до 10 человек» → 10. Нет числа — ограничения нет (в базе не больше 20). То же — src/group-limit.js
create or replace function public.group_limit(p text) returns int
language sql immutable set search_path to 'public' as $$
  select nullif(coalesce(
    substring(p from '(?i)(\d{1,3})\s*(?:чел|мест|гост|peo|per|pax|guest)'),
    substring(p from '(?i)(?:до|up to|max)\D{0,3}(\d{1,3})'),
    substring(p from '(\d{1,3})\D*$'))::int, 0);
$$;

-- 3. Длительность тура в минутах — то же, что tourLength в src/tour-plan.js (совпадение проверяет тест)
create or replace function public.tour_minutes(p_duration text, p_plan jsonb) returns int
language plpgsql immutable set search_path to 'public' as $$
declare m numeric; h numeric; mm numeric; days int;
begin
  if p_duration ~ '^\d{1,6}$' then
    m := p_duration::numeric;
  elsif p_duration ~* '\d\s*(дн|ден|day)' then
    m := substring(p_duration from '(?i)(\d{1,3})\s*(?:дн|ден|day)')::numeric * 1440;
  else
    h := replace(substring(p_duration from '(?i)(\d{1,3}(?:[.,]\d+)?)\s*(?:ч|h)'), ',', '.')::numeric;
    mm := substring(p_duration from '(?i)(\d{1,4})\s*(?:мин|min)')::numeric;
    m := case when h is null and mm is null then 90 else coalesce(h, 0) * 60 + coalesce(mm, 0) end;
  end if;
  select count(*) into days from jsonb_array_elements(coalesce(p_plan, '[]'::jsonb)) x
   where coalesce(x ->> 'time', '') = ''
     and x ->> 'title' ~* '^((день|День|ДЕНЬ|day|күн|Күн|кун|Кун|kun|gün|tag|jour|día|dia)\s*\d{1,2}|\d{1,2}\s*[-–]?\s*(день|күн|кун|kun|gün|day))(?!\d)';
  if days > 1 then m := greatest(m, days * 1440); end if;
  return least(m, 43200)::int;
end $$;

-- когда гид занят этой бронью; время неизвестно — занят весь день
create or replace function public.booking_span(b public.booking_requests) returns tstzrange
language sql stable security definer set search_path to 'public' as $$
  select tstzrange(s.at, s.at + make_interval(mins =>
           case when b.meet_at is null and b.start_time is null then greatest(s.mins, 1440) else greatest(s.mins, 1) end))
    from (select coalesce(b.meet_at, (b.date + coalesce(b.start_time, '00:00')::time) at time zone 'Asia/Bishkek') at,
                 public.tour_minutes(t.duration, t.itinerary) mins
            from public.tours t where t.id = b.tour_id) s;
$$;
revoke all on function public.booking_span(public.booking_requests) from public, anon, authenticated;

-- 4. Переходы. Без проверок — только сервер (cron, pay-result); админ раньше мог оживить отменённую заявку
create or replace function public.booking_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  new.updated_at := now();
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') then return new; end if;

  if new.guide_id is distinct from old.guide_id and new.guide_id is not null
     and not exists (select 1 from public.guides g where g.id = new.guide_id and g.agency_id = old.agency_id) then
    raise exception 'guide of another agency';
  end if;

  if new.status is distinct from old.status then
    if not (
         (old.status = 'pending'   and new.status in ('confirmed','declined','cancelled','expired'))
      or (old.status = 'confirmed' and new.status in ('done','cancelled'))
    ) then
      raise exception 'bad status change % -> %', old.status, new.status;
    end if;
    if new.status = 'done' and old.date > (now() at time zone 'Asia/Bishkek')::date then
      raise exception 'tour is not over yet';
    end if;
    if new.status = 'cancelled' and old.paid_at is not null and not public.is_admin() then
      raise exception 'paid booking: refund first';
    end if;
    -- причину отказа требует экран кабинета; база не требует, чтобы старая версия кабинета не ломалась
  end if;

  -- у туров без кабинета (agency_id null) гидов нет, их ведёт админ
  if new.status = 'confirmed' and old.agency_id is not null then
    -- удалили самого гида (on delete set null) — его строки уже нет, не мешаем
    if new.guide_id is null and (old.status <> 'confirmed'
         or exists (select 1 from public.guides g where g.id = old.guide_id)) then
      raise exception 'guide_required';
    end if;
    if new.guide_id is not null
       and row(new.status, new.guide_id, new.meet_at) is distinct from row(old.status, old.guide_id, old.meet_at) then
      perform 1 from public.guides where id = new.guide_id for no key update; -- два подтверждения разом — по очереди
      if exists (select 1 from public.booking_requests o
                  where o.guide_id = new.guide_id and o.id <> new.id and o.status = 'confirmed'
                    and o.date between new.date - 31 and new.date + 31
                    -- вторая заявка в ту же группу — не пересечение
                    and not (o.tour_id = new.tour_id and o.date = new.date and o.start_time is not distinct from new.start_time)
                    and public.booking_span(o) && public.booking_span(new)) then
        raise exception 'guide_busy';
      end if;
    end if;
  end if;
  return new;
end $$;

-- 5. Гида с поездками впереди не удалить: поездка осталась бы без гида
create or replace function public.guide_delete_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if exists (select 1 from public.agencies where id = old.agency_id) -- удаляют всё агентство — пропускаем
     and exists (select 1 from public.booking_requests where guide_id = old.id and status = 'confirmed'
                    and (date >= (now() at time zone 'Asia/Bishkek')::date or upper(public.booking_span(booking_requests)) > now())) then
    raise exception 'guide_has_trips';
  end if;
  return old;
end $$;
revoke all on function public.guide_delete_guard() from public, anon, authenticated;
drop trigger if exists guide_delete_guard on public.guides;
create trigger guide_delete_guard before delete on public.guides for each row execute function public.guide_delete_guard();

-- 6. Новая заявка: лимит мест и снимок
create or replace function public.booking_fill() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare t public.tours; today date := (now() at time zone 'Asia/Bishkek')::date;
begin
  select tr.* into t from public.tours tr
   where tr.id = new.tour_id and tr.published and public.path_open(tr.regions)
     and (tr.agency_id is null or tr.agency_id in (select public.approved_agency_ids()));
  if not found then
    raise exception 'tour not available';
  end if;
  -- старые версии сумму не присылают
  if new.total_usd is not null and new.total_usd is distinct from t.price * new.guests then
    raise exception 'price_changed';
  end if;
  if new.guests > public.group_limit(t.group_size) then
    raise exception 'too_many_guests';
  end if;
  new.agency_id := t.agency_id;
  new.total_usd := t.price * new.guests;
  new.currency := 'USD';
  select c.usd_to_kgs into new.usd_to_kgs from public.app_config c;
  -- 10%, но не меньше 150 сом: та же формула — src/booking-fee.js
  new.fee_kgs := case when new.total_usd > 0 then greatest(150, round(new.total_usd * new.usd_to_kgs * 0.1)) end;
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
