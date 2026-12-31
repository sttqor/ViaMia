-- Воронка: просмотр тура → начал заявку → заявка → подтверждена → отменена.
-- С устройства приходят только два обезличенных счётчика (день, событие, тур, платформа) — ни id человека, ни id устройства.
-- Остальное считается из броней и журнала. Откат: drop function public.funnel(int), public.track_event(text, text, text); drop table public.funnel_daily;
create table if not exists public.funnel_daily (
  day date not null,
  event text not null check (event in ('tour_view', 'booking_start')),
  tour_id text not null references public.tours(id) on delete cascade,
  platform text not null check (platform in ('web', 'app')),
  n int not null default 0,
  primary key (day, event, tour_id, platform)
);
alter table public.funnel_daily enable row level security;
revoke all on table public.funnel_daily from public, anon, authenticated;

-- shortcut: вызвать может любой гость, счётчик можно накрутить; понадобится точность — лимит по ip в edge function
create or replace function public.track_event(p_event text, p_tour text, p_platform text) returns void
language sql security definer set search_path to 'public' as $$
  insert into public.funnel_daily as f (day, event, tour_id, platform, n)
  select (now() at time zone 'Asia/Bishkek')::date, p_event, t.id, p_platform, 1 from public.tours t where t.id = p_tour and t.published
  on conflict (day, event, tour_id, platform) do update set n = f.n + 1;
$$;
revoke all on function public.track_event(text, text, text) from public;
grant execute on function public.track_event(text, text, text) to anon, authenticated;

create or replace function public.funnel(p_days int) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare since date := (now() at time zone 'Asia/Bishkek')::date - least(greatest(p_days, 1), 365) + 1;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  return (select jsonb_build_object(
      'view', coalesce(sum(n) filter (where event = 'tour_view'), 0),
      'start', coalesce(sum(n) filter (where event = 'booking_start'), 0)) from public.funnel_daily where day >= since)
    || (select jsonb_build_object(
      'created', count(*),
      'confirmed', count(*) filter (where b.status in ('confirmed', 'done') or exists (
          select 1 from public.audit_log l where l.entity = 'booking_requests' and l.entity_id = b.id::text and l.new_status = 'confirmed')),
      'cancelled', count(*) filter (where b.status = 'cancelled'),
      'declined', count(*) filter (where b.status in ('declined', 'expired')))
      from public.booking_requests b where (b.created_at at time zone 'Asia/Bishkek')::date >= since);
end $$;
revoke all on function public.funnel(int) from public, anon;
grant execute on function public.funnel(int) to authenticated;
