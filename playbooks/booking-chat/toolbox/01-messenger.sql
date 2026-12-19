-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- Чат с агентством как мессенджер: ответы, правка, удаление, реакции.
-- Применено 11.12.2026 (Supabase MCP, миграция booking_chat_messenger).
-- Прямого UPDATE/DELETE у клиентов нет (политик нет) — всё через функции ниже, они проверяют автора.

alter table public.booking_messages
  add column if not exists reply_to uuid references public.booking_messages(id) on delete set null,
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists reactions jsonb not null default '{}'::jsonb; -- {"👍": ["<user id>", …]}

-- вставка: ответ — только на сообщение той же брони; служебные поля клиент не задаёт
create or replace function public.message_fill()
 returns trigger language plpgsql security definer set search_path to 'public'
as $$
declare b public.booking_requests;
begin
  select * into b from public.booking_requests where id = new.booking_id;
  if not found then raise exception 'no booking'; end if;
  if b.status not in ('pending','confirmed','done') then raise exception 'chat closed'; end if;
  new.sender_id := auth.uid();
  new.from_guide := b.guide_id in (select public.my_guide_ids())
                and b.agency_id not in (select public.my_live_agencies());
  new.from_agency := new.from_guide or b.agency_id in (select public.my_live_agencies());
  if not new.from_agency and b.user_id is distinct from auth.uid() then raise exception 'not your booking'; end if;
  if new.reply_to is not null and not exists (
    select 1 from public.booking_messages m where m.id = new.reply_to and m.booking_id = new.booking_id) then
    new.reply_to := null;
  end if;
  new.created_at := now();
  new.edited_at := null;
  new.deleted_at := null;
  new.reactions := '{}'::jsonb;
  new.body := btrim(new.body);
  return new;
end $$;

-- правка своего сообщения (бронь не закрыта)
create or replace function public.edit_booking_message(p_id uuid, p_body text)
 returns public.booking_messages language plpgsql security definer set search_path to 'public'
as $$
declare r public.booking_messages;
begin
  update public.booking_messages m set body = btrim(p_body), edited_at = now()
   where m.id = p_id and m.sender_id = auth.uid() and m.deleted_at is null
     and exists (select 1 from public.booking_requests b where b.id = m.booking_id and b.status in ('pending','confirmed','done'))
  returning * into r;
  if not found then raise exception 'cannot edit'; end if;
  return r;
end $$;

-- удаление своего: строка остаётся (на неё могут ссылаться ответы), текст стирается
create or replace function public.delete_booking_message(p_id uuid)
 returns public.booking_messages language plpgsql security definer set search_path to 'public'
as $$
declare r public.booking_messages;
begin
  update public.booking_messages set body = '—', deleted_at = now(), reactions = '{}'::jsonb
   where id = p_id and sender_id = auth.uid() and deleted_at is null
  returning * into r;
  if not found then raise exception 'cannot delete'; end if;
  return r;
end $$;

-- реакция: одна на человека; та же ещё раз — снять
create or replace function public.react_booking_message(p_id uuid, p_emoji text)
 returns public.booking_messages language plpgsql security definer set search_path to 'public'
as $$
declare r public.booking_messages; uid text := auth.uid()::text; cur jsonb; had boolean; k text; out jsonb := '{}'::jsonb; arr jsonb;
begin
  if uid is null or p_emoji not in ('👍','❤️','🔥','🙏','👌') then raise exception 'bad reaction'; end if;
  select * into r from public.booking_messages where id = p_id for update;
  if not found or r.deleted_at is not null or not public.can_see_booking(r.booking_id) then raise exception 'cannot react'; end if;
  cur := r.reactions;
  had := coalesce(cur -> p_emoji, '[]'::jsonb) ? uid;
  for k in select jsonb_object_keys(cur) loop
    select coalesce(jsonb_agg(e), '[]'::jsonb) into arr from jsonb_array_elements_text(cur -> k) e where e <> uid;
    if jsonb_array_length(arr) > 0 then out := out || jsonb_build_object(k, arr); end if;
  end loop;
  if not had then
    out := out || jsonb_build_object(p_emoji, coalesce(out -> p_emoji, '[]'::jsonb) || to_jsonb(uid));
  end if;
  update public.booking_messages set reactions = out where id = p_id returning * into r;
  return r;
end $$;

revoke all on function public.edit_booking_message(uuid, text), public.delete_booking_message(uuid), public.react_booking_message(uuid, text) from public, anon;
grant execute on function public.edit_booking_message(uuid, text), public.delete_booking_message(uuid), public.react_booking_message(uuid, text) to authenticated;

-- прочитано ли (галочки): когда другая сторона последний раз открывала чат
create or replace function public.chat_read_state(p_booking uuid)
 returns table (tourist_read_at timestamptz, agency_read_at timestamptz)
 language sql stable security definer set search_path to 'public'
as $$
  select b.tourist_read_at, b.agency_read_at from public.booking_requests b
   where b.id = p_booking and public.can_see_booking(b.id);
$$;
revoke all on function public.chat_read_state(uuid) from public, anon;
grant execute on function public.chat_read_state(uuid) to authenticated;
