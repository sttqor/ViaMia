-- Первое напоминание агентству о заявке без ответа — через час, а не через три (второе — как было, за 6 часов до конца).
-- Откат: remind_stale_bookings — тело из supabase/schema.sql.
create or replace function public.remind_stale_bookings() returns integer
language plpgsql security definer set search_path to 'public' as $$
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
       and ((e.sent = 0 and b.created_at < now() - interval '1 hour')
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
end $$;
