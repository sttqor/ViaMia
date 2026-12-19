-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- Чат «туристов рядом»: договориться о встрече прямо на карте.
-- Написать можно только тому, кто сейчас виден, и только если виден ты сам.
-- Сообщения живут сутки (старше — не видны и удаляются при следующей отправке).
-- Блокировка: заблокированный не пишет тебе, и вы не видите друг друга на карте.
-- Код приложения: src/nearby-api.js, src/useNearbyChat.js.

create table if not exists public.nearby_blocks (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id)
);
alter table public.nearby_blocks enable row level security;
drop policy if exists nearby_blocks_own on public.nearby_blocks;
create policy nearby_blocks_own on public.nearby_blocks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and blocked_id <> auth.uid());

-- блок в любую сторону (security definer: чужие блоки из приложения не читаются)
create or replace function public.nearby_blocked(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.nearby_blocks
    where (user_id = auth.uid() and blocked_id = other) or (user_id = other and blocked_id = auth.uid())
  );
$$;

-- на карте не видно тех, с кем блок
drop policy if exists nearby_read on public.nearby_presence;
create policy nearby_read on public.nearby_presence for select to authenticated
  using (user_id = auth.uid() or (until > now() and public.nearby_visible() and not public.nearby_blocked(user_id)));

create table if not exists public.nearby_messages (
  id          uuid primary key default gen_random_uuid(),
  from_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  to_id       uuid not null references auth.users (id) on delete cascade,
  from_name   text,
  from_avatar text,
  to_name     text,
  to_avatar   text,
  body        text not null check (char_length(btrim(body)) between 1 and 500),
  created_at  timestamptz not null default now()
);
create index if not exists nearby_messages_to_idx on public.nearby_messages (to_id, created_at desc);
create index if not exists nearby_messages_from_idx on public.nearby_messages (from_id, created_at desc);
create index if not exists nearby_messages_age_idx on public.nearby_messages (created_at);

alter table public.nearby_messages enable row level security;

drop policy if exists nearby_messages_read on public.nearby_messages;
create policy nearby_messages_read on public.nearby_messages for select to authenticated
  using (auth.uid() in (from_id, to_id) and created_at > now() - interval '1 day');

drop policy if exists nearby_messages_insert on public.nearby_messages;
create policy nearby_messages_insert on public.nearby_messages for insert to authenticated
  with check (
    from_id = auth.uid()
    and to_id <> auth.uid()
    and public.nearby_visible()
    and exists (select 1 from public.nearby_presence p where p.user_id = to_id and p.until > now())
    and not public.nearby_blocked(to_id)
  );

create or replace function public.nearby_messages_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare a record; b record;
begin
  new.from_id := auth.uid();
  new.created_at := now();
  new.body := btrim(new.body);
  select name, avatar_url into a from public.profiles where id = new.from_id;
  select name, avatar_url into b from public.profiles where id = new.to_id;
  new.from_name := left(a.name, 60); new.from_avatar := a.avatar_url;
  new.to_name := left(b.name, 60);   new.to_avatar := b.avatar_url;
  delete from public.nearby_messages where created_at < now() - interval '1 day';
  return new;
end $$;

drop trigger if exists nearby_messages_fill on public.nearby_messages;
create trigger nearby_messages_fill before insert on public.nearby_messages
  for each row execute function public.nearby_messages_fill();

-- новые сообщения сразу (Realtime, видны только разрешённые RLS строки)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'nearby_messages') then
    alter publication supabase_realtime add table public.nearby_messages;
  end if;
end $$;
