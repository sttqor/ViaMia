-- Занятые дни: день закрыт, только когда гостей не может взять ни один гид агентства.
-- Гид = одна группа. Занимают день подтверждённые поездки и выходные гида; заявка без ответа — нет.
-- Гидов в кабинете нет (или тур без кабинета) — все дни открыты.
-- Откат: booking_fill — из 20261231100000_booking_rules.sql; drop function booking_guides, tour_days, guide_slots; колонку можно оставить.
alter table public.guides add column if not exists days_off date[] not null default '{}' check (cardinality(days_off) <= 400);

-- сколько гостей возьмёт каждый гид на этот выезд; why — почему ноль: off (выходной), busy (другая поездка)
-- p_at — время встречи, если агентство его уже выбрало; p_skip — сама заявка, себе не мешает
create or replace function public.guide_slots(p_tour text, p_days date[], p_times text[], p_at timestamptz default null, p_skip uuid default null)
returns table (day date, start_time text, guide_id uuid, seats int, why text)
language sql stable security definer set search_path to 'public' as $$
  with t as (
    select tr.agency_id, n.mins, greatest(ceil(n.mins / 1440.0)::int, 1) days, coalesce(public.group_limit(tr.group_size), 99) lim
      from public.tours tr, lateral (select public.tour_minutes(tr.duration, tr.itinerary) mins) n where tr.id = p_tour
  ), g as (
    select gd.id, gd.days_off from public.guides gd join t on t.agency_id = gd.agency_id where gd.active
  ), o as materialized ( -- когда гид занят, считаем один раз на поездку
    select r.guide_id, r.tour_id, r.date, r.start_time, r.guests, public.booking_span(r) span
      from public.booking_requests r
     where r.guide_id in (select g.id from g) and r.status = 'confirmed' and r.id is distinct from p_skip
       and r.date between (select min(x) from unnest(p_days) x) - 31 and (select max(x) from unnest(p_days) x) + 31
  ), b as (
    -- поездка × дни, в которые она мешает начать этот тур: соединяем по равенству дня, а не перебором всех поездок на каждый день года
    select o.guide_id, n::date as day, o.span, o.guests, o.tour_id = p_tour and o.date = n::date as same_day, o.start_time
      from t, o, generate_series((lower(o.span) at time zone 'Asia/Bishkek')::date - t.days, (upper(o.span) at time zone 'Asia/Bishkek')::date, interval '1 day') n
  ), s as (
    select d.day, tm.at_time, tstzrange(a.at, a.at + make_interval(mins => case when a.known then greatest(t.mins, 1) else greatest(t.mins, 1440) end)) span,
           -- время неизвестно — гид возьмёт и вторую поездку за день, если вместе не больше 12 часов
           case when a.known then 0 else greatest(0, 720 - t.mins) end spare
      from t, unnest(p_days) d(day), unnest(p_times) tm(at_time),
           lateral (select coalesce(p_at, (d.day + coalesce(tm.at_time, '00:00')::time) at time zone 'Asia/Bishkek') at,
                           p_at is not null or tm.at_time is not null known) a
  ), x as (
    select s.day, s.at_time, g.id, s.spare,
           coalesce(sum(b.guests) filter (where b.same_day and b.start_time is not distinct from s.at_time), 0) taken,
           coalesce(sum(extract(epoch from upper(b.span * s.span) - lower(b.span * s.span)) / 60)
                    filter (where not (b.same_day and b.start_time is not distinct from s.at_time)), 0) busy
      from s cross join g left join b on b.guide_id = g.id and b.day = s.day and b.span && s.span
     group by s.day, s.at_time, g.id, s.spare
  )
  select x.day, x.at_time, x.id, case when w.why is null then greatest(0, t.lim - x.taken)::int else 0 end, w.why
    from t cross join x join g on g.id = x.id
    cross join lateral (
      select case when exists (select 1 from unnest(g.days_off) o(day) where o.day between x.day and x.day + t.days - 1) then 'off'
                  when x.busy > x.spare then 'busy' end why) w;
$$;
revoke all on function public.guide_slots(text, date[], text[], timestamptz, uuid) from public, anon, authenticated;

-- календарь туриста: { "2027-07-01 09:00": 3 } — самая большая компания, которую ещё возьмут. Свободных дней в ответе нет
create or replace function public.tour_days(p_tour text, p_times text[] default null) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with times as (select coalesce(array_agg(x), array[null]::text[]) list from unnest(p_times[1:6]) x where x ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  days as (select array_agg((now() at time zone 'Asia/Bishkek')::date + n) list from generate_series(0, 365) n)
  select coalesce(jsonb_object_agg(r.day || ' ' || coalesce(r.start_time, ''), r.seats), '{}'::jsonb)
    from (select s.day, s.start_time, max(s.seats) seats
            from public.tours t, times, days, public.guide_slots(t.id, days.list, times.list) s
           where t.id = p_tour and t.published and public.path_open(t.regions) and t.agency_id in (select public.approved_agency_ids())
           group by s.day, s.start_time, t.group_size
          having max(s.seats) < coalesce(public.group_limit(t.group_size), 99)) r;
$$;
revoke all on function public.tour_days(text, text[]) from public;
grant execute on function public.tour_days(text, text[]) to anon, authenticated;

-- экран заявки в кабинете: { гид: { seats, why } }
create or replace function public.booking_guides(p_booking uuid, p_at timestamptz default null) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(s.guide_id, jsonb_build_object('seats', s.seats, 'why', s.why)), '{}'::jsonb)
    from public.booking_requests b, public.guide_slots(b.tour_id, array[b.date], array[b.start_time], p_at, b.id) s
   where b.id = p_booking and (b.agency_id in (select public.my_live_agencies()) or public.is_admin());
$$;
revoke all on function public.booking_guides(uuid, timestamptz) from public, anon;
grant execute on function public.booking_guides(uuid, timestamptz) to authenticated;

-- новая заявка: прежние правила + свободный гид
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
  if new.date < today or new.date > today + 365 then
    raise exception 'bad date';
  end if;
  -- гидов нет — строк нет, сравнение с null заявку пропускает
  if new.guests > (select max(s.seats) from public.guide_slots(t.id, array[new.date], array[new.start_time]) s) then
    raise exception 'day_full';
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
  return new;
end $$;
