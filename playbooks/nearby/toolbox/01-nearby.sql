-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- «Туристы рядом»: человек сам включает видимость на карте и она держится, пока он не выключит (как друзья в 2ГИС).
-- Пока приложение открыто, оно раз в 30 с обновляет место; закрыл — через 15 мин метка пропадает.
-- Место хранится только примерное (округление ~100 м делает база, не приложение).
-- Видят друг друга только те, кто сам сейчас виден: подглядывать, не показывая себя, нельзя.
-- Имя и фото берутся из profiles, подделать их из приложения нельзя.
-- Код приложения: src/nearby-api.js (общий для сайта и телефона).

create table if not exists public.nearby_presence (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name       text,
  avatar_url text,
  lat        double precision not null check (lat between -90 and 90),
  lng        double precision not null check (lng between -180 and 180),
  until      timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists nearby_presence_until_idx on public.nearby_presence (until);

alter table public.nearby_presence enable row level security;

-- виден ли сейчас сам спрашивающий (security definer — без рекурсии в политике)
create or replace function public.nearby_visible() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.nearby_presence where user_id = auth.uid() and until > now());
$$;

drop policy if exists nearby_read on public.nearby_presence;
create policy nearby_read on public.nearby_presence for select to authenticated
  using (user_id = auth.uid() or (until > now() and public.nearby_visible()));

drop policy if exists nearby_insert on public.nearby_presence;
create policy nearby_insert on public.nearby_presence for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists nearby_update on public.nearby_presence;
create policy nearby_update on public.nearby_presence for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists nearby_delete on public.nearby_presence;
create policy nearby_delete on public.nearby_presence for delete to authenticated
  using (user_id = auth.uid());

create or replace function public.nearby_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  new.user_id := auth.uid();
  select name, avatar_url into p from public.profiles where id = new.user_id;
  new.name := left(p.name, 60);
  new.avatar_url := p.avatar_url;
  new.lat := round(new.lat / 0.001) * 0.001;     -- ~100 м
  new.lng := round(new.lng / 0.00125) * 0.00125; -- ~100 м на широте Оша
  new.until := now() + interval '15 minutes'; -- живая метка: без обновлений пропадает
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists nearby_fill on public.nearby_presence;
create trigger nearby_fill before insert or update on public.nearby_presence
  for each row execute function public.nearby_fill();
