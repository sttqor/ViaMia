-- Области рядом с городами: добавляем Чуйскую, остальным ставим рамку и масштаб всей области. Пока скрыты.
-- Точка — главный город области. Открыть всем — supabase/open-regions.sql.
insert into public.cities (id, kind, name, center_lat, center_lng, default_zoom, bbox, status, sort) values
  ('chuy',       'city', 'Чуй',         42.8419, 75.3015, 7, '{73.14,41.94,77.11,43.2}',  'off', 25),
  ('issyk-kul',  'city', 'Иссык-Куль',  42.4907, 78.3936, 7, '{75.8,41.47,79.59,42.86}',  'off', 30),
  ('naryn',      'city', 'Нарын',       41.4287, 75.9911, 7, '{74.01,40.69,76.5,42.44}',  'off', 40),
  ('jalal-abad', 'city', 'Джалал-Абад', 40.9333, 73.0000, 7, '{70.7,40.85,74.05,42.04}',  'off', 50),
  ('batken',     'city', 'Баткен',      40.0626, 70.8194, 7, '{69.3,39.6,72.2,40.31}',    'off', 60),
  ('talas',      'city', 'Талас',       42.5228, 72.2427, 7, '{71.15,42.05,73.07,42.8}',  'off', 70)
on conflict (id) do update set default_zoom = excluded.default_zoom, bbox = excluded.bbox;
