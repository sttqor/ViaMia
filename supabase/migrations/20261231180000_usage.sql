-- Что делают без гида: открыли прогулку, добавили в маршрут, построили путь, поделились, искали и не нашли.
-- Обезличенный счётчик: день, событие, город, сайт или приложение. Ни человека, ни устройства, ни текста поиска.
-- Откат: drop function public.usage_report(int), public.track_usage(text, text, text); drop table public.usage_daily;
create table public.usage_daily (
  day date not null,
  event text not null check (event in ('walk_open', 'route_add', 'route_build', 'share', 'search_empty')),
  city_id text not null references public.cities(id) on delete cascade,
  platform text not null check (platform in ('web', 'app')),
  n int not null default 0,
  primary key (day, event, city_id, platform)
);
alter table public.usage_daily enable row level security;
revoke all on table public.usage_daily from public, anon, authenticated;

-- shortcut: какую именно прогулку открыли, не знаем — прогулки пока в коде, а не в базе; переедут — добавить tour_id
create function public.track_usage(p_event text, p_city text, p_platform text) returns void
language sql security definer set search_path to 'public' as $$
  insert into public.usage_daily as u (day, event, city_id, platform, n)
  select (now() at time zone 'Asia/Bishkek')::date, p_event, c.id, p_platform, 1 from public.cities c where c.id = p_city
  on conflict (day, event, city_id, platform) do update set n = u.n + 1;
$$;
revoke all on function public.track_usage(text, text, text) from public;
grant execute on function public.track_usage(text, text, text) to anon, authenticated;

-- [{event, city, n}], большие числа сверху
create function public.usage_report(p_days int) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare since date := (now() at time zone 'Asia/Bishkek')::date - least(greatest(p_days, 1), 365) + 1;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('event', event, 'city', city_id, 'n', total) order by total desc, city_id), '[]')
    from (select event, city_id, sum(n) as total from public.usage_daily where day >= since group by event, city_id) s);
end $$;
revoke all on function public.usage_report(int) from public, anon;
grant execute on function public.usage_report(int) to authenticated;

-- Служебные функции триггеров: снаружи вызывать незачем (подсказка проверки Supabase). Триггеры работают и без этого права.
revoke execute on function public.booking_rate_limit(), public.guide_link_guard(), public.guide_notify(), public.guide_photo_sync(),
  public.nearby_fill(), public.nearby_messages_fill(), public.tour_reviews_fill() from public, anon, authenticated;
alter function public.payments_live() set search_path to 'public';
