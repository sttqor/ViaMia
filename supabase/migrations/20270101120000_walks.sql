-- Прогулки без сборки: здесь только правки и новые, 59 вшитых остаются в src/selfTours.js (работают без сети).
-- Слияние — src/walks.js, редактор — Модерация → «Прогулки». Старые версии приложения таблицу не читают.
-- Откат: drop table public.walks; drop function public.walk_ok(jsonb);
create function public.walk_ok(d jsonb) returns boolean
language sql immutable set search_path to '' as $$
  -- сломанная карточка не должна уронить экран у всех: обязательные поля и их типы проверяет база
  select coalesce(
    jsonb_typeof(d) = 'object' and octet_length(d::text) <= 20000
    and d ->> 'category' in ('tours', 'practices', 'food', 'trips', 'trekking')
    and jsonb_typeof(d -> 'lat') = 'number' and jsonb_typeof(d -> 'lng') = 'number'
    and jsonb_typeof(d -> 'regions') = 'array' and jsonb_array_length(d -> 'regions') between 1 and 8
    and jsonb_typeof(d -> 'highlights') = 'array' and jsonb_typeof(d -> 'en' -> 'highlights') = 'array'
    and d ->> 'image' ~ '^https://upload\.wikimedia\.org/' -- только свободные фото
    and btrim(d ->> 'duration') <> ''
    and not exists (select 1 from unnest(array['title', 'type', 'place', 'meeting', 'description']) k
                     where coalesce(btrim(d ->> k), '') = '' or coalesce(btrim(d -> 'en' ->> k), '') = ''), false);
$$;

create table public.walks (
  id text primary key check (id ~ '^self-[a-z0-9-]{2,60}$'),
  hidden boolean not null default false, -- убрать с показа, в том числе вшитую
  data jsonb not null check (public.walk_ok(data)),
  created_at timestamptz not null default now()
);
alter table public.walks enable row level security;
revoke all on public.walks from anon, authenticated;
grant select on public.walks to anon, authenticated;
grant insert, update, delete on public.walks to authenticated;
create policy walks_read on public.walks for select to anon, authenticated using (true);
create policy walks_insert on public.walks for insert to authenticated with check ((select public.is_admin()));
create policy walks_update on public.walks for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy walks_delete on public.walks for delete to authenticated using ((select public.is_admin()));
