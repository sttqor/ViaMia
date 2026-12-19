-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- Push в приложении (Expo): токены телефонов для FCM (android) и APNs (iphone). Написано 28.11.2026, ещё не применено.
-- Применять ПОСЛЕ 04-push.sql (там pushed_at и триггер event_push → push-send). Повторный запуск безопасен.
-- Телефон: mobile/lib/push.js; отправка: supabase/functions/push-send (тот же триггер, что и для сайта).

create table if not exists public.native_push_tokens (
  token       text primary key,                        -- FCM-токен (android) или APNs device token (iphone)
  user_id     uuid not null references auth.users (id) on delete cascade,
  platform    text not null check (platform in ('android', 'ios')),
  lang        text not null default 'ru',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (length(token) between 20 and 4096 and length(lang) <= 5)
);
create index if not exists native_push_tokens_user_idx on public.native_push_tokens (user_id);
alter table public.native_push_tokens enable row level security;

drop policy if exists native_push_own_read on public.native_push_tokens;
create policy native_push_own_read on public.native_push_tokens for select to authenticated
  using (user_id = (select auth.uid()));
-- писать — только через функции ниже

-- сохранить/обновить токен этого телефона (телефон был у другого аккаунта — переходит текущему)
create or replace function public.save_native_push(p_token text, p_platform text, p_lang text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into public.native_push_tokens (token, user_id, platform, lang)
  values (p_token, auth.uid(), p_platform, coalesce(nullif(p_lang, ''), 'ru'))
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform,
        lang = excluded.lang, updated_at = now();
end $$;
revoke all on function public.save_native_push(text, text, text) from public, anon;
grant execute on function public.save_native_push(text, text, text) to authenticated;

create or replace function public.drop_native_push(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from public.native_push_tokens where token = p_token and user_id = auth.uid();
$$;
revoke all on function public.drop_native_push(text) from public, anon;
grant execute on function public.drop_native_push(text) to authenticated;
