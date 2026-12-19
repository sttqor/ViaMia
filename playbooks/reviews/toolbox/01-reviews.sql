-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- Отзывы о турах. Применён к живой базе ViaMia 02.12.2026.
-- Видны всем; писать, править и удалять — только свой отзыв, по одному на тур.
-- Код приложения: src/reviews-api.js (общий для сайта и телефона).

create table if not exists public.tour_reviews (
  id          uuid primary key default gen_random_uuid(),
  tour_id     text not null,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_name text check (author_name is null or char_length(author_name) <= 60),
  rating      int  not null check (rating between 1 and 5),
  body        text not null check (char_length(btrim(body)) between 3 and 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tour_id, user_id)
);

create index if not exists tour_reviews_tour_idx on public.tour_reviews (tour_id, created_at desc);

alter table public.tour_reviews enable row level security;

drop policy if exists tour_reviews_read on public.tour_reviews;
create policy tour_reviews_read on public.tour_reviews for select using (true);

drop policy if exists tour_reviews_insert on public.tour_reviews;
create policy tour_reviews_insert on public.tour_reviews for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists tour_reviews_update on public.tour_reviews;
create policy tour_reviews_update on public.tour_reviews for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists tour_reviews_delete on public.tour_reviews;
create policy tour_reviews_delete on public.tour_reviews for delete to authenticated
  using (user_id = auth.uid());

-- user_id из приложения подделать нельзя: всегда автор запроса
create or replace function public.tour_reviews_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  new.updated_at := now();
  if tg_op = 'UPDATE' then new.created_at := old.created_at; new.tour_id := old.tour_id; end if;
  return new;
end $$;

drop trigger if exists tour_reviews_fill on public.tour_reviews;
create trigger tour_reviews_fill before insert or update on public.tour_reviews
  for each row execute function public.tour_reviews_fill();
