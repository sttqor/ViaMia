-- Остаток аудита 26.12. Таблицы не переписывает и данных не меняет.

-- 1. Настройки с сервера: выключить «рядом» или попросить обновиться без новой сборки.
--    Менять: Supabase → Table editor → app_config. Оплату выключают ключи и payments_live().
create table if not exists public.app_config (
  id boolean primary key default true check (id), -- строка всегда одна
  min_version text not null default '1.0.0' check (min_version ~ '^\d{1,4}\.\d{1,4}\.\d{1,4}$'),
  nearby_on boolean not null default true
);
insert into public.app_config default values on conflict do nothing;
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;
grant select on public.app_config to anon, authenticated;
drop policy if exists app_config_read on public.app_config;
create policy app_config_read on public.app_config for select to anon, authenticated using (true);

-- «рядом» выключено — не работает и у старых версий: через эту функцию идут чтение меток и отправка сообщений
create or replace function public.nearby_visible() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select nearby_on from public.app_config), true)
     and exists (select 1 from public.nearby_presence where user_id = auth.uid() and until > now());
$$;

-- 2. Бронь: день считаем по Ошу; прислали сумму, а цена уже другая — отказ, а не молчаливая замена
create or replace function public.booking_fill() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare t public.tours; today date := (now() at time zone 'Asia/Bishkek')::date;
begin
  select tr.* into t from public.tours tr
   where tr.id = new.tour_id and tr.published
     and (tr.agency_id is null
          or exists (select 1 from public.agencies a where a.id = tr.agency_id and a.status = 'approved'));
  if not found then
    raise exception 'tour not available';
  end if;
  -- старые версии сумму не присылают
  if new.total_usd is not null and new.total_usd is distinct from t.price * new.guests then
    raise exception 'price_changed';
  end if;
  new.agency_id := t.agency_id;
  new.total_usd := t.price * new.guests;
  new.status := 'pending';
  new.created_at := now();
  new.updated_at := now();
  new.user_id := auth.uid();
  new.paid_at := null;
  new.paid_amount := null;
  new.paid_currency := null;
  new.payment_id := null;
  new.guide_id := null;
  new.meet_at := null;
  new.agency_note := null;
  new.decline_reason := null;
  new.tourist_read_at := null;
  new.agency_read_at := null;
  if new.date < today or new.date > today + 365 then
    raise exception 'bad date';
  end if;
  return new;
end $$;

-- 3. Сообщения «рядом»: старые убирает cron nearby-cleanup, а не каждая отправка
create or replace function public.nearby_messages_fill() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare a record; b record;
begin
  new.from_id := auth.uid();
  new.created_at := now();
  new.body := btrim(new.body);
  select name, avatar_url into a from public.profiles where id = new.from_id;
  select name, avatar_url into b from public.profiles where id = new.to_id;
  new.from_name := left(a.name, 60); new.from_avatar := a.avatar_url;
  new.to_name := left(b.name, 60);   new.to_avatar := b.avatar_url;
  return new;
end $$;

-- 4. Удаление аккаунта: будущие заявки отменяем (агентство узнает), имя и контакт стираем.
--    Оплаченные не трогаем — нужны для учёта и споров (так сказано в политике).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); today date := (now() at time zone 'Asia/Bishkek')::date;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.agencies where owner_user_id = uid) then raise exception 'agency_owner'; end if;
  if exists (select 1 from public.admins where user_id = uid) then raise exception 'admin'; end if;
  -- строки под замком: оплата, пришедшая в эту же секунду, подождёт и увидит отмену
  perform 1 from public.booking_requests where user_id = uid for update;
  if exists (select 1 from public.booking_requests where user_id = uid and status = 'confirmed' and paid_at is not null
                and date >= today) then raise exception 'paid_booking'; end if;
  update public.booking_requests set status = 'cancelled'
   where user_id = uid and paid_at is null and status in ('pending','confirmed') and date >= today;
  update public.booking_events e set payload = e.payload - 'name' - 'contact'
    from public.booking_requests b where b.id = e.booking_id and b.user_id = uid and b.paid_at is null;
  update public.booking_requests set name = 'Аккаунт удалён', contact = 'удалён' where user_id = uid and paid_at is null;
  delete from auth.users where id = uid;
end $$;

-- 5. Лишние права: приложению нужны только чтение и запись строк
revoke truncate, references, trigger, maintain on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger, maintain on tables from anon, authenticated;

-- 6. Уведомления колокольчика старше 90 дней (так сказано в политике)
select cron.schedule('events-cleanup', '27 3 * * *', $$delete from public.booking_events where created_at < now() - interval '90 days'$$);
