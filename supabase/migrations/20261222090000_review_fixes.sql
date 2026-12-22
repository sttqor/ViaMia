-- Исправления ревью 22.12.2026. Повторный запуск безопасен. Проверка — supabase/db.test.mjs (npm test).

-- 1. «Состоялся» — только в день тура или позже (открывает отзывы).
-- 2. Оплаченную бронь агентство само не отменяет: деньги возвращает ViaMia, отменяет админ.
create or replace function public.booking_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  new.updated_at := now();
  if public.is_trusted() then return new; end if;

  if new.guide_id is distinct from old.guide_id and new.guide_id is not null
     and not exists (select 1 from public.guides g where g.id = new.guide_id and g.agency_id = old.agency_id) then
    raise exception 'guide of another agency';
  end if;

  if new.status is distinct from old.status then
    if not (
         (old.status = 'pending'   and new.status in ('confirmed','declined','cancelled','expired'))
      or (old.status = 'confirmed' and new.status in ('done','cancelled'))
    ) then
      raise exception 'bad status change % -> %', old.status, new.status;
    end if;
    if new.status = 'done' and old.date > (now() at time zone 'Asia/Bishkek')::date then
      raise exception 'tour is not over yet';
    end if;
    if new.status = 'cancelled' and old.paid_at is not null then
      raise exception 'paid booking: refund first';
    end if;
    -- причину отказа требует экран кабинета; база не требует, чтобы старая версия кабинета не ломалась
  end if;
  return new;
end $$;

-- 3. Отзыв на свой тур не пишут ни владелец агентства, ни его гид
create or replace function public.tour_reviews_fill() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  new.user_id := auth.uid();
  if tg_op = 'UPDATE' then new.created_at := old.created_at; new.tour_id := old.tour_id; end if;
  if exists (select 1 from public.tours t join public.agencies a on a.id = t.agency_id
              where t.id = new.tour_id
                and (a.owner_user_id = new.user_id
                     or exists (select 1 from public.guides g where g.agency_id = a.id and g.user_id = new.user_id))) then
    raise exception 'own tour';
  end if;
  new.author_name := (select nullif(left(btrim(name), 60), '') from public.profiles where id = new.user_id);
  new.updated_at := now();
  return new;
end $$;

-- 4. Не больше 30 сообщений в минуту от одного человека (чат брони и «туристы рядом» — каждый отдельно)
create or replace function public.message_rate_limit() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  if auth.uid() is null then return new; end if;
  if tg_table_name = 'booking_messages' then
    select count(*) into n from public.booking_messages where sender_id = auth.uid() and created_at > now() - interval '1 minute';
  else
    select count(*) into n from public.nearby_messages where from_id = auth.uid() and created_at > now() - interval '1 minute';
  end if;
  if n >= 30 then raise exception 'rate_limited:1' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function public.message_rate_limit() from public, anon, authenticated;
drop trigger if exists message_rate_limit on public.booking_messages;
create trigger message_rate_limit before insert on public.booking_messages for each row execute function public.message_rate_limit();
drop trigger if exists message_rate_limit on public.nearby_messages;
create trigger message_rate_limit before insert on public.nearby_messages for each row execute function public.message_rate_limit();

-- 5. Выставленный счёт Freedom Pay: повторное нажатие «оплатить» открывает его же, а оплата сверяется с его суммой,
--    а не с сегодняшним курсом. Читают и пишут только серверные функции (pay-init, pay-result).
create table if not exists public.payment_attempts (
  booking_id uuid primary key references public.booking_requests(id) on delete cascade,
  url text not null,
  amount numeric not null,
  currency text not null,
  created_at timestamptz not null default now()
);
alter table public.payment_attempts enable row level security;
revoke all on table public.payment_attempts from public, anon, authenticated;
grant all on table public.payment_attempts to service_role;
