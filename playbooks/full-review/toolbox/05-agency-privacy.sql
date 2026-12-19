-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- Данные агентства видят только владелец и админ. Всем остальным — карточка:
-- название, логотип, «проверено», год основания, примерно туристов в год.
-- Запросы 1.0.1 вида tours?select=*,agency:agencies(...) работают как раньше: функция agencies(tours)
-- подменяет связь по внешнему ключу (computed relationship в PostgREST).

alter table public.agencies
  add column if not exists founded_year int check (founded_year between 1900 and 2100),
  add column if not exists tourists_per_year int check (tourists_per_year between 1 and 1000000);
grant select, insert, update (founded_year, tourists_per_year) on public.agencies to authenticated;

-- только форма карточки; напрямую не читается, строки отдают функции ниже
create or replace view public.agency_cards with (security_invoker = true) as
  select id, name, verified, logo_url, status, founded_year, tourists_per_year from public.agencies;
revoke all on public.agency_cards from anon, authenticated;

create or replace function public.agencies(public.tours) returns setof public.agency_cards
rows 1 language sql stable security definer set search_path to 'public' as $$
  select * from public.agency_cards c where c.id = $1.agency_id
    and (c.status = 'approved' or public.is_admin()
         or exists (select 1 from public.agencies a where a.id = c.id and a.owner_user_id = auth.uid()));
$$;

create or replace function public.agencies(public.guides) returns setof public.agency_cards
rows 1 language sql stable security definer set search_path to 'public' as $$
  select * from public.agency_cards c where c.id = $1.agency_id
    and (c.status = 'approved' or public.is_admin()
         or exists (select 1 from public.guides g where g.agency_id = c.id and g.user_id = auth.uid())
         or exists (select 1 from public.agencies a where a.id = c.id and a.owner_user_id = auth.uid()));
$$;

-- политика туров смотрела в agencies под правами читателя — теперь он строк не видит
create or replace function public.approved_agency_ids() returns setof uuid
language sql stable security definer set search_path to 'public' as $$
  select id from public.agencies where status = 'approved';
$$;

drop policy if exists tours_read on public.tours;
create policy tours_read on public.tours for select using (
  (published and (agency_id is null or agency_id in (select public.approved_agency_ids())))
  or agency_id in (select id from public.agencies where owner_user_id = (select auth.uid()))
  or exists (select 1 from public.booking_requests br where br.tour_id = tours.id and br.user_id = (select auth.uid()))
  or public.is_admin()
);

drop policy if exists agencies_read on public.agencies;
create policy agencies_read on public.agencies for select to authenticated
  using (owner_user_id = (select auth.uid()) or public.is_admin());

notify pgrst, 'reload schema';
