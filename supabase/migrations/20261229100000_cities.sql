-- Города: справочник, места и прогулки. Всё нынешнее — Ош ('osh').
-- Откат: drop function public.city_places(text); drop table public.routes, public.places;
--        drop function public.route_guard(), public.path_open(text[]), public.path_ok(text[]); drop table public.cities;
--        (сначала откатить 20261229110000_tour_cities.sql)

-- status: off — город закрыт, agency — агентства уже добавляют туры, open — видят все.
-- kind 'area' (Алай) — только точка пути: в переключателе не показывается.
-- «Весь Кыргызстан» строкой не будет: это «без фильтра», поэтому id 'all' занят.
create table public.cities (
  id text primary key check (id ~ '^[a-z][a-z-]{1,29}$' and id <> 'all'),
  kind text not null default 'city' check (kind in ('city','area')),
  name text not null,
  i18n jsonb not null default '{}', -- {"en": {"name": "Osh"}}: для городов, которых ещё нет в src/cities.js
  center_lat double precision not null,
  center_lng double precision not null,
  default_zoom real not null default 13,
  bbox double precision[] check (cardinality(bbox) = 4), -- запад, юг, восток, север
  status text not null default 'off' check (status in ('off','agency','open')),
  places_version integer not null default 0, -- вырос — приложение перечитывает места города
  sort integer not null default 100,
  check (kind = 'city' or status = 'off')
);
alter table public.cities enable row level security;
revoke all on public.cities from anon, authenticated;
grant select on public.cities to anon, authenticated;
create policy cities_read on public.cities for select to anon, authenticated using (true);

insert into public.cities (id, kind, name, center_lat, center_lng, default_zoom, bbox, status, sort) values
  ('osh',        'city', 'Ош',         40.5283, 72.7985, 14, '{72.62,40.43,73.0,40.66}',  'open', 10),
  ('bishkek',    'city', 'Бишкек',     42.8765, 74.6037, 13, '{74.48,42.79,74.72,42.96}', 'off',  20),
  ('issyk-kul',  'city', 'Иссык-Куль', 42.4907, 78.3936, 12, null, 'off', 30),
  ('naryn',      'city', 'Нарын',      41.4287, 75.9911, 13, null, 'off', 40),
  ('jalal-abad', 'city', 'Джалал-Абад', 40.9333, 73.0000, 13, null, 'off', 50),
  ('batken',     'city', 'Баткен',     40.0626, 70.8194, 13, null, 'off', 60),
  ('talas',      'city', 'Талас',      42.5228, 72.2427, 13, null, 'off', 70),
  ('alay',       'area', 'Алай',       39.7300, 73.2500, 9,  null, 'off', 200);

-- путь: 1–8 точек справочника без повторов, начинается с города
create function public.path_ok(r text[]) returns boolean
language sql stable set search_path to 'public' as $$
  select coalesce(array_ndims(r) = 1 and array_lower(r, 1) = 1 and cardinality(r) <= 8
    and (select count(*) from public.cities where id = any(r)) = cardinality(r)
    and exists (select 1 from public.cities where id = r[1] and kind = 'city'), false);
$$;

-- туристы видят тур, если в его пути есть открытый город
create function public.path_open(r text[]) returns boolean
language sql stable set search_path to 'public' as $$
  select exists (select 1 from public.cities where id = any(r) and status = 'open');
$$;

create table public.places (
  id text primary key check (id ~ '^[nwr][0-9]+$'), -- id из OpenStreetMap: на нём держатся избранное, фото и ссылки
  city_id text not null references public.cities(id),
  cat text not null,
  name text not null default '',
  lat double precision not null,
  lng double precision not null,
  info jsonb not null default '{}', -- остальное, как в src/places-osm.json: часы, телефон, адрес…
  published boolean not null default true,
  updated_at timestamptz not null default now()
);
create index places_city_idx on public.places (city_id) where published;

create table public.routes (
  id text primary key,
  regions text[] not null default '{osh}',
  city_id text generated always as (regions[1]) stored not null references public.cities(id),
  category text not null,
  type text not null,
  title text not null,
  place text not null,
  duration text not null,
  images text[] not null default '{}',
  lat double precision not null,
  lng double precision not null,
  meeting text,
  description text,
  highlights text[] not null default '{}',
  includes text[] not null default '{}',
  i18n jsonb not null default '{}',
  info jsonb not null default '{}',
  published boolean not null default false,
  sort integer not null default 100
);
create function public.route_guard() returns trigger
language plpgsql set search_path to 'public' as $$
begin
  if not public.path_ok(new.regions) then raise exception 'bad_regions'; end if;
  return new;
end $$;
create trigger route_guard before insert or update on public.routes for each row execute function public.route_guard();

-- пишут места и прогулки только сервисный ключ и SQL Editor
alter table public.places enable row level security;
alter table public.routes enable row level security;
revoke all on public.places, public.routes from anon, authenticated;
grant select on public.places, public.routes to anon, authenticated;
create policy places_read on public.places for select to anon, authenticated using (published);
create policy routes_read on public.routes for select to anon, authenticated using (published and public.path_open(regions));

-- места города одним ответом: обычный запрос Supabase обрежет до 1000 строк
create function public.city_places(p_city text) returns jsonb
language sql stable set search_path to 'public' as $$
  select jsonb_build_object('version', c.places_version, 'list', coalesce((
    select jsonb_agg(p.info || jsonb_build_object('id', p.id, 'cat', p.cat, 'name', p.name, 'lat', p.lat, 'lng', p.lng) order by p.cat, p.name, p.id)
      from public.places p where p.city_id = c.id and p.published), '[]'::jsonb))
  from public.cities c where c.id = p_city;
$$;
