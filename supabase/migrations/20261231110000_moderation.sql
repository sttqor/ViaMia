-- Модерация: причина отказа обязательна, неполный тур не уходит на проверку, пауза до разбора жалобы,
-- жалоба на тур, журнал действий. Проверка — supabase/db.test.mjs.
-- Откат: tour_guard — из 20261219193248, agency_guard и approved_agency_ids — из schema.sql,
--   report_content и resolve_report — из 20261226120000 (сначала удалить жалобы на туры и вернуть reports.target_id тип uuid).

-- 1. Пауза: тур или все туры агентства не видны и не бронируются; действующие поездки и чаты работают
alter table public.tours add column if not exists paused_at timestamptz;
alter table public.agencies add column if not exists paused_at timestamptz;

create or replace function public.approved_agency_ids() returns setof uuid
language sql stable security definer set search_path to 'public' as $$
  select id from public.agencies where status = 'approved' and paused_at is null;
$$;

create or replace function public.moderation_pause(p_kind text, p_id text, p_on boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare at timestamptz := case when p_on then now() end;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  if p_kind = 'tour' then
    update public.tours set paused_at = at where id = p_id and (paused_at is null) = p_on;
  elsif p_kind = 'agency' then
    update public.agencies set paused_at = at where id = p_id::uuid and (paused_at is null) = p_on;
  else
    raise exception 'bad kind';
  end if;
end $$;
revoke all on function public.moderation_pause(text, text, boolean) from public, anon;
grant execute on function public.moderation_pause(text, text, boolean) to authenticated;

-- на паузе новые поездки не подтверждаются: иначе турист оплатит тур, на который пожаловались
create or replace function public.booking_pause_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if exists (select 1 from public.tours t left join public.agencies a on a.id = t.agency_id
              where t.id = new.tour_id and (t.paused_at is not null or a.paused_at is not null)) then
    raise exception 'tour_paused';
  end if;
  return new;
end $$;
revoke all on function public.booking_pause_guard() from public, anon, authenticated;
drop trigger if exists booking_pause_guard on public.booking_requests;
create trigger booking_pause_guard before update of status on public.booking_requests
  for each row when (new.status = 'confirmed' and old.status is distinct from 'confirmed') execute function public.booking_pause_guard();

-- 2. Агентство
create or replace function public.agency_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if public.is_trusted() then
    if new.status in ('rejected', 'blocked') and (tg_op = 'INSERT' or new.status is distinct from old.status)
       and coalesce(btrim(new.reject_reason), '') = '' then
      raise exception 'reason_required';
    end if;
    -- пауза — не проверка: метку «проверено» не трогаем
    if tg_op = 'INSERT' or new.paused_at is not distinct from old.paused_at then new.verified := new.status = 'approved'; end if;
    if tg_op = 'INSERT' or new.status is distinct from old.status then new.reviewed_at := now(); end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.verified := false;
    new.reject_reason := null;
    new.reviewed_at := null;
    new.paused_at := null;
    return new;
  end if;
  if old.status = 'blocked' then raise exception 'agency blocked'; end if;
  new.status := old.status;
  new.verified := old.verified;
  new.reject_reason := old.reject_reason;
  new.reviewed_at := old.reviewed_at;
  new.owner_user_id := old.owner_user_id;
  new.paused_at := old.paused_at;
  if old.status = 'rejected'
     or row(new.legal_name, new.inn, new.license_no, new.doc_paths)
        is distinct from row(old.legal_name, old.inn, old.license_no, old.doc_paths) then
    new.status := 'pending';
    new.verified := false;
    new.reject_reason := null;
  elsif row(new.name, new.logo_url) is distinct from row(old.name, old.logo_url) then
    new.verified := false;
  end if;
  return new;
end $$;

-- 3. Тур
create or replace function public.tour_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare a public.agencies;
begin
  if public.is_trusted() then
    if tg_op = 'UPDATE' and new.status = 'rejected' and old.status is distinct from 'rejected'
       and coalesce(btrim(new.reject_reason), '') = '' then
      raise exception 'reason_required';
    end if;
    new.published := new.status = 'published' and new.paused_at is null;
    if new.status = 'published' then
      new.reject_reason := null;
      new.published_once := true;
      new.approved_hash := public.tour_content_hash(new);
    end if;
    return new;
  end if;
  select * into a from public.agencies where id = new.agency_id;
  if not found or a.status = 'blocked' then raise exception 'agency not allowed'; end if;
  new.agency_name := a.name;
  if tg_op = 'INSERT' then
    new.rating := null; new.reviews := 0; new.badge := null; new.sort := 100;
    new.reject_reason := null; new.published_once := false; new.approved_hash := null;
    new.paused_at := null;
    new.i18n := '{}'::jsonb; -- переводы ставит только админ: их не видно в проверке
    if new.status not in ('draft','review') then new.status := 'draft'; end if;
  else
    new.rating := old.rating; new.reviews := old.reviews; new.badge := old.badge; new.sort := old.sort;
    new.agency_id := old.agency_id;
    new.reject_reason := old.reject_reason;
    new.published_once := old.published_once;
    new.approved_hash := old.approved_hash;
    new.paused_at := old.paused_at;
    new.i18n := old.i18n;
    if new.status is distinct from old.status and new.status not in ('draft','review','hidden') then
      raise exception 'only admin can publish';
    end if;
    -- скрыть можно только опубликованный (снятый админом тур — rejected — так не вернуть)
    if new.status = 'hidden' and old.status not in ('published','hidden') then
      raise exception 'only published tour can be hidden';
    end if;
    if old.status = 'published' and new.status = 'published' then
      new.status := 'review';
    end if;
    if old.status = 'hidden' and new.status = 'review' and old.approved_hash is not null
       and public.tour_content_hash(new) = old.approved_hash then
      new.status := 'published';
    end if;
  end if;
  if new.status = 'review' and (tg_op = 'INSERT' or old.status is distinct from 'review') then
    -- подробные требования — checklist в src/agency/tour-form.js; здесь то, без чего тур показать нельзя (цена — tours_price_required)
    if cardinality(new.images) = 0 or coalesce(btrim(new.meeting), '') = '' or coalesce(btrim(new.description), '') = '' then
      raise exception 'tour_incomplete';
    end if;
    new.submitted_at := now();
    new.reject_reason := null;
  end if;
  new.published := new.status = 'published' and new.paused_at is null;
  return new;
end $$;

-- 4. Жалоба на тур. У туров id — текст, поэтому target_id тоже текст
alter table public.reports alter column target_id type text using target_id::text;
alter table public.reports drop constraint if exists reports_kind_check;
alter table public.reports add constraint reports_kind_check check (kind in ('nearby', 'message', 'review', 'tour'));

create or replace function public.report_tour(p_tour text, p_reason text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); t public.tours; owner uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into t from public.tours where id = p_tour
     and (published or exists (select 1 from public.booking_requests b where b.tour_id = p_tour and b.user_id = me));
  if not found then raise exception 'not_found'; end if;
  select owner_user_id into owner from public.agencies where id = t.agency_id;
  if owner = me then raise exception 'not_found'; end if;
  if (select count(*) from public.reports where reporter_id = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limited';
  end if;
  insert into public.reports (reporter_id, offender_id, kind, target_id, reason, context, body)
  values (me, owner, 'tour', t.id, p_reason, t.agency_name, t.title)
  on conflict (reporter_id, kind, target_id) where resolved_at is null do nothing;
end $$;
revoke all on function public.report_tour(text, text) from public, anon;
grant execute on function public.report_tour(text, text) to authenticated;

-- «убрать» тур — вернуть агентству с причиной; «нарушения нет» — снять паузу с тура
create or replace function public.resolve_report(p_id uuid, p_remove boolean) returns boolean
language plpgsql security definer set search_path to 'public' as $$
declare r public.reports;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  update public.reports set resolved_at = now(), removed = p_remove where id = p_id and resolved_at is null returning * into r;
  if not found then return false; end if;
  if r.kind = 'tour' then
    if p_remove then
      update public.tours set status = 'rejected', paused_at = null, reject_reason = 'Снят после жалобы. Исправьте тур и отправьте на проверку'
       where id = r.target_id;
    elsif not exists (select 1 from public.reports where kind = 'tour' and target_id = r.target_id and resolved_at is null) then
      update public.tours set paused_at = null where id = r.target_id and paused_at is not null;
    end if;
  elsif p_remove then
    if r.kind = 'review' then
      delete from public.tour_reviews where id = r.target_id::uuid;
    elsif r.kind = 'message' then
      update public.booking_messages set body = '—', deleted_at = now(), reactions = '{}'::jsonb where id = r.target_id::uuid and deleted_at is null;
    else
      delete from public.nearby_messages where from_id = r.target_id::uuid;
      delete from public.nearby_presence where user_id = r.target_id::uuid;
    end if;
  end if;
  return true;
end $$;

-- 5. Журнал: кто, когда и какой статус сменил. Пишет только триггер, читает только админ, хранится год
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid references auth.users(id) on delete set null,
  actor_role text not null, -- admin | agency | tourist | server
  entity text not null,     -- agencies | tours | booking_requests
  entity_id text not null,
  title text,
  old_status text,
  new_status text,          -- paused / resumed — пауза
  reason text
);
create index if not exists audit_log_entity_idx on public.audit_log (entity, entity_id, at desc);
create index if not exists audit_log_at_idx on public.audit_log (at desc);
alter table public.audit_log enable row level security;
revoke all on table public.audit_log from public, anon, authenticated;
grant select on table public.audit_log to authenticated;
drop policy if exists audit_log_read_admin on public.audit_log;
create policy audit_log_read_admin on public.audit_log for select to authenticated using ((select public.is_admin()));

create or replace function public.audit_write() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare o jsonb := to_jsonb(old); n jsonb := to_jsonb(new); me uuid := auth.uid(); who text;
begin
  who := case when me is null then 'server' when public.is_admin() then 'admin'
              when exists (select 1 from public.agencies where owner_user_id = me) then 'agency' else 'tourist' end;
  if n ->> 'status' is distinct from o ->> 'status' then
    insert into public.audit_log (actor, actor_role, entity, entity_id, title, old_status, new_status, reason)
    values (me, who, tg_table_name, n ->> 'id', coalesce(n ->> 'title', n ->> 'code', n ->> 'name'),
            o ->> 'status', n ->> 'status', coalesce(n ->> 'reject_reason', n ->> 'decline_reason'));
  end if;
  if (n ->> 'paused_at' is null) is distinct from (o ->> 'paused_at' is null) then
    insert into public.audit_log (actor, actor_role, entity, entity_id, title, old_status, new_status)
    values (me, who, tg_table_name, n ->> 'id', coalesce(n ->> 'title', n ->> 'name'), n ->> 'status',
            case when n ->> 'paused_at' is null then 'resumed' else 'paused' end);
  end if;
  return null;
end $$;
revoke all on function public.audit_write() from public, anon, authenticated;
drop trigger if exists audit_write on public.agencies;
create trigger audit_write after update on public.agencies for each row execute function public.audit_write();
drop trigger if exists audit_write on public.tours;
create trigger audit_write after update on public.tours for each row execute function public.audit_write();
drop trigger if exists audit_write on public.booking_requests;
create trigger audit_write after update of status on public.booking_requests for each row execute function public.audit_write();

select cron.schedule('audit-cleanup', '37 3 * * *', $$delete from public.audit_log where at < now() - interval '1 year'$$);
