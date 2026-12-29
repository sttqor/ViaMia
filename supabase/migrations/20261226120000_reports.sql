-- Жалобы (аудит 26.12, 8.1): «туристы рядом», чат брони, отзывы. Повторный запуск безопасен. Проверка — supabase/db.test.mjs.
-- Только новая таблица и функции: существующие таблицы не меняются и не блокируются.
-- Откат: select cron.unschedule('reports-cleanup'); drop function public.resolve_report(uuid, boolean), public.report_content(text, uuid, text); drop table public.reports;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  offender_id uuid references auth.users(id) on delete cascade,
  kind text not null check (kind in ('nearby', 'message', 'review')),
  target_id uuid not null, -- nearby: человек; message и review: строка
  reason text not null check (reason in ('spam', 'abuse', 'fraud', 'other')),
  context text,            -- код брони или id тура
  body text not null,      -- копия на момент жалобы: сообщения «рядом» живут сутки
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  removed boolean not null default false
);
-- повторное нажатие — та же жалоба; после разбора можно пожаловаться снова
create unique index if not exists reports_open_once on public.reports (reporter_id, kind, target_id) where resolved_at is null;
create index if not exists reports_reporter_idx on public.reports (reporter_id, created_at);
create index if not exists reports_offender_idx on public.reports (offender_id);
create index if not exists reports_list_idx on public.reports (created_at desc);

alter table public.reports enable row level security;
revoke all on table public.reports from public, anon, authenticated;
grant select on table public.reports to authenticated;
drop policy if exists reports_read_admin on public.reports;
create policy reports_read_admin on public.reports for select to authenticated using ((select public.is_admin()));

-- Пожаловаться можно только на чужое и только на то, что видишь сам. Кто автор и что написано, берёт база, а не запрос.
create or replace function public.report_content(p_kind text, p_target uuid, p_reason text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); who uuid; what text; ctx text;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_kind = 'review' then
    select r.user_id, concat_ws(': ', r.author_name, r.body), r.tour_id into who, what, ctx
      from public.tour_reviews r where r.id = p_target and r.user_id <> me;
  elsif p_kind = 'message' then
    select m.sender_id, m.body, b.code into who, what, ctx
      from public.booking_messages m join public.booking_requests b on b.id = m.booking_id
     where m.id = p_target and m.deleted_at is null and m.sender_id is distinct from me and public.can_see_booking(m.booking_id);
  elsif p_kind = 'nearby' and p_target <> me then
    if exists (select 1 from public.nearby_messages m
                where (m.from_id = p_target and m.to_id = me) or (m.from_id = me and m.to_id = p_target))
       or (public.nearby_visible() and exists (select 1 from public.nearby_presence p where p.user_id = p_target and p.until > now())) then
      select p.id, concat_ws(E'\n', coalesce(nullif(btrim(p.name), ''), '—'),
               (select string_agg(x.body, E'\n' order by x.created_at) from
                 (select m.body, m.created_at from public.nearby_messages m
                   where m.from_id = p_target and m.to_id = me order by m.created_at desc limit 20) x))
        into who, what from public.profiles p where p.id = p_target;
    end if;
  end if;
  if what is null then raise exception 'not_found'; end if;
  if (select count(*) from public.reports where reporter_id = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limited';
  end if;
  insert into public.reports (reporter_id, offender_id, kind, target_id, reason, context, body)
  values (me, who, p_kind, p_target, p_reason, ctx, what)
  on conflict (reporter_id, kind, target_id) where resolved_at is null do nothing;
end $$;
revoke all on function public.report_content(text, uuid, text) from public, anon;
grant execute on function public.report_content(text, uuid, text) to authenticated;

-- Админ разобрал: p_remove — ещё и убрать то, на что жаловались. false — уже разобрал другой админ.
create or replace function public.resolve_report(p_id uuid, p_remove boolean) returns boolean
language plpgsql security definer set search_path to 'public' as $$
declare r public.reports;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  update public.reports set resolved_at = now(), removed = p_remove where id = p_id and resolved_at is null returning * into r;
  if not found then return false; end if;
  if p_remove then
    if r.kind = 'review' then
      delete from public.tour_reviews where id = r.target_id;
    elsif r.kind = 'message' then
      update public.booking_messages set body = '—', deleted_at = now(), reactions = '{}'::jsonb where id = r.target_id and deleted_at is null;
    else
      delete from public.nearby_messages where from_id = r.target_id;
      delete from public.nearby_presence where user_id = r.target_id;
    end if;
  end if;
  return true;
end $$;
revoke all on function public.resolve_report(uuid, boolean) from public, anon;
grant execute on function public.resolve_report(uuid, boolean) to authenticated;

-- разобранные жалобы храним 90 дней (так сказано в политике)
select cron.schedule('reports-cleanup', '17 3 * * *', $$delete from public.reports where resolved_at < now() - interval '90 days'$$);
