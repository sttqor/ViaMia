-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- Бронь туров, у агентства которых ещё нет кабинета в ViaMia (туры загружены с их сайтов). Применено 04.12.
-- Заявка у тура с агентством-кабинетом идёт как раньше — агентству в кабинет.
-- Заявка у тура без кабинета сохраняется (agency_id = null), а админам приходит событие 'lead'
-- (push: кто, контакт, тур, агентство) — админ передаёт её агентству. Когда агентство подключится,
-- его турам ставят agency_id — и новые заявки пойдут ему в кабинет.

create or replace function public.booking_fill()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare t public.tours;
begin
  select tr.* into t from public.tours tr
   where tr.id = new.tour_id and tr.published
     and (tr.agency_id is null
          or exists (select 1 from public.agencies a where a.id = tr.agency_id and a.status = 'approved'));
  if not found then
    raise exception 'tour not available';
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
  if new.date < current_date or new.date > current_date + 365 then
    raise exception 'bad date';
  end if;
  return new;
end $function$;

create or replace function public.booking_notify()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare t text; ag text; src text;
begin
  select title, agency_name, source_url into t, ag, src from public.tours where id = new.tour_id;
  if tg_op = 'INSERT' then
    if new.agency_id is not null then
      insert into public.booking_events (booking_id, to_agency, kind, payload)
      values (new.id, new.agency_id, 'new', jsonb_build_object('tour', t, 'date', new.date, 'guests', new.guests));
    else
      -- у агентства нет кабинета: уведомить админов, чтобы передали заявку агентству
      insert into public.booking_events (booking_id, to_user, kind, payload)
      select new.id, ad.user_id, 'lead',
             jsonb_build_object('tour', t, 'date', new.date, 'guests', new.guests, 'name', new.name,
                                'contact', new.contact, 'agency', ag, 'url', src)
        from public.admins ad;
    end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    if new.status = 'cancelled' and old.status in ('pending','confirmed') and auth.uid() is distinct from
         (select owner_user_id from public.agencies where id = new.agency_id) then
      if new.agency_id is not null then
        insert into public.booking_events (booking_id, to_agency, kind, payload)
        values (new.id, new.agency_id, 'cancelled', jsonb_build_object('tour', t, 'date', new.date));
      else
        insert into public.booking_events (booking_id, to_user, kind, payload)
        select new.id, ad.user_id, 'cancelled', jsonb_build_object('tour', t, 'date', new.date) from public.admins ad;
      end if;
    elsif new.user_id is not null then
      insert into public.booking_events (booking_id, to_user, kind, payload)
      values (new.id, new.user_id, new.status,
              jsonb_build_object('tour', t, 'date', new.date, 'reason', new.decline_reason));
    end if;
  elsif new.user_id is not null and new.status = 'confirmed'
        and row(new.guide_id, new.meet_at, new.agency_note) is distinct from row(old.guide_id, old.meet_at, old.agency_note) then
    insert into public.booking_events (booking_id, to_user, kind, payload)
    values (new.id, new.user_id, 'updated', jsonb_build_object('tour', t, 'date', new.date));
  end if;
  return new;
end $function$;
