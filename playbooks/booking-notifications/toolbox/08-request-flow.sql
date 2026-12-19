-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- Заявки: время начала, запрет второй такой же заявки, напоминания агентству (решение 19.12.2026).
-- Применять через MCP / SQL editor. Повторный запуск безопасен.

-- 1. Время начала, которое выбрал турист («Старт в 9:00 и 16:00» в описании тура → src/start-times.js)
alter table public.booking_requests add column if not exists start_time text;
alter table public.booking_requests drop constraint if exists booking_requests_start_time_check;
alter table public.booking_requests add constraint booking_requests_start_time_check
  check (start_time is null or start_time ~ '^([01]\d|2[0-3]):[0-5]\d$');

-- 2. Тот же человек, тур и дата — одна живая заявка. Имя индекса читает приложение (booking.errDup)
create unique index if not exists booking_no_dup on public.booking_requests (user_id, tour_id, date)
  where status in ('pending', 'confirmed');

-- 3. Время начала — в уведомлении о новой заявке (остальное в функции без изменений)
create or replace function public.booking_notify()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare t text; ag text; src text;
begin
  select title, agency_name, source_url into t, ag, src from public.tours where id = new.tour_id;
  if tg_op = 'INSERT' then
    if new.agency_id is not null then
      insert into public.booking_events (booking_id, to_agency, kind, payload)
      values (new.id, new.agency_id, 'new', jsonb_build_object('tour', t, 'date', new.date, 'time', new.start_time, 'guests', new.guests));
    else
      insert into public.booking_events (booking_id, to_user, kind, payload)
      select new.id, ad.user_id, 'lead',
             jsonb_build_object('tour', t, 'date', new.date, 'time', new.start_time, 'guests', new.guests, 'name', new.name,
                                'contact', new.contact, 'agency', ag, 'url', src)
        from public.admins ad;
    end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    if new.status = 'cancelled' and old.status in ('pending','confirmed') and auth.uid() is distinct from
         (select owner_user_id from public.agencies where id = new.agency_id) then
      if new.agency_id is not null then
        insert into public.booking_events (booking_id, to_agency, kind, payload)
        values (new.id, new.agency_id, 'cancelled', jsonb_build_object('tour', t, 'date', new.date));
      else
        insert into public.booking_events (booking_id, to_user, kind, payload)
        select new.id, ad.user_id, 'cancelled', jsonb_build_object('tour', t, 'date', new.date) from public.admins ad;
      end if;
    elsif new.user_id is not null then
      insert into public.booking_events (booking_id, to_user, kind, payload)
      values (new.id, new.user_id, new.status,
              jsonb_build_object('tour', t, 'date', new.date, 'reason', new.decline_reason));
    end if;
  elsif new.user_id is not null and new.status = 'confirmed'
        and row(new.guide_id, new.meet_at, new.agency_note) is distinct from row(old.guide_id, old.meet_at, old.agency_note) then
    insert into public.booking_events (booking_id, to_user, kind, payload)
    values (new.id, new.user_id, 'updated', jsonb_build_object('tour', t, 'date', new.date));
  end if;
  return new;
end $function$;

-- 4. Нет ответа: агентству напоминание через 3 часа и второе после 18 (сгорает в 24), со вторым — событие админам.
--    Только с 8 до 22 по Ошу: ночью не будим.
create or replace function public.remind_stale_bookings()
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare r record; n integer := 0; p jsonb;
begin
  if extract(hour from now() at time zone 'Asia/Bishkek') not between 8 and 21 then return 0; end if;
  for r in
    select b.id, b.agency_id, b.date, b.start_time, b.guests, t.title, a.name as agency, e.sent,
           greatest(1, floor(extract(epoch from (b.created_at + interval '24 hours' - now())) / 3600))::int as hours_left
      from public.booking_requests b
      join public.tours t on t.id = b.tour_id
      join public.agencies a on a.id = b.agency_id
      cross join lateral (select count(*) as sent, max(created_at) as last
                            from public.booking_events where booking_id = b.id and kind = 'reminder') e
     where b.status = 'pending' and b.created_at > now() - interval '24 hours'
       and ((e.sent = 0 and b.created_at < now() - interval '3 hours')
         or (e.sent = 1 and b.created_at < now() - interval '18 hours' and e.last < now() - interval '3 hours'))
  loop
    p := jsonb_build_object('tour', r.title, 'date', r.date, 'time', r.start_time, 'guests', r.guests,
                            'left', r.hours_left, 'agency', r.agency);
    insert into public.booking_events (booking_id, to_agency, kind, payload) values (r.id, r.agency_id, 'reminder', p);
    if r.sent = 1 then
      insert into public.booking_events (booking_id, to_user, kind, payload)
      select r.id, ad.user_id, 'stale', p from public.admins ad;
    end if;
    n := n + 1;
  end loop;
  return n;
end $function$;
revoke execute on function public.remind_stale_bookings() from public, anon, authenticated;

select cron.schedule('remind-bookings', '5,20,35,50 * * * *', 'select public.remind_stale_bookings()');
