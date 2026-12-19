-- Полная схема базы ViaMia на 20.12.2026 — снимок рабочей базы (сверены функции, политики, столбцы, индексы, права).
-- Только для ЧИСТОЙ базы Supabase: SQL Editor → этот файл → потом supabase/migrations/*.sql по порядку → supabase/seed.sql.
-- На рабочей базе не сработает и ничего не изменит (первая же проверка остановит).
-- Любая новая правка базы — новый файл в supabase/migrations/, этот не менять. Проверка — supabase/db.test.mjs (npm test).
do $$ begin
  if to_regclass('public.tours') is not null then raise exception 'схема уже стоит: правки — в supabase/migrations'; end if;
end $$;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- права ниже выписаны явно; права по умолчанию возвращаются в конце файла
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;
select set_config('search_path', '', false);
set check_function_bodies = false;

SET default_tablespace = '';

SET default_table_access_method = heap;

CREATE TABLE public.agencies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    phone text,
    telegram text,
    verified boolean DEFAULT false NOT NULL,
    logo_url text,
    owner_user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    legal_name text,
    inn text,
    license_no text,
    address text,
    email text,
    website text,
    about text,
    doc_paths text[] DEFAULT '{}'::text[] NOT NULL,
    reject_reason text,
    reviewed_at timestamp with time zone,
    founded_year integer,
    tourists_per_year integer,
    CONSTRAINT agencies_founded_year_check CHECK (((founded_year >= 1900) AND (founded_year <= 2100))),
    CONSTRAINT agencies_inn_check CHECK (((inn IS NULL) OR (inn ~ '^[0-9]{14}$'::text))),
    CONSTRAINT agencies_name_check CHECK (((char_length(name) >= 2) AND (char_length(name) <= 120))),
    CONSTRAINT agencies_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'blocked'::text]))),
    CONSTRAINT agencies_tourists_per_year_check CHECK (((tourists_per_year >= 1) AND (tourists_per_year <= 1000000)))
);

CREATE VIEW public.agency_cards WITH (security_invoker='true') AS
 SELECT id,
    name,
    verified,
    logo_url,
    status,
    founded_year,
    tourists_per_year
   FROM public.agencies;

CREATE TABLE public.guides (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    agency_id uuid NOT NULL,
    name text NOT NULL,
    photo_url text,
    langs text[] DEFAULT '{}'::text[] NOT NULL,
    phone text,
    show_phone boolean DEFAULT false NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    email text,
    user_id uuid,
    CONSTRAINT guides_name_check CHECK (((char_length(name) >= 2) AND (char_length(name) <= 80))),
    CONSTRAINT guides_phone_check CHECK (((phone IS NULL) OR (char_length(phone) <= 40))),
    CONSTRAINT guides_photo_url_check CHECK (((photo_url IS NULL) OR (char_length(photo_url) <= 500)))
);

CREATE FUNCTION public.agencies(public.guides) RETURNS SETOF public.agency_cards
    LANGUAGE sql STABLE SECURITY DEFINER ROWS 1
    SET search_path TO 'public'
    AS $_$
  select * from public.agency_cards c where c.id = $1.agency_id
    and (c.status = 'approved' or public.is_admin()
         or exists (select 1 from public.guides g where g.agency_id = c.id and g.user_id = auth.uid())
         or exists (select 1 from public.agencies a where a.id = c.id and a.owner_user_id = auth.uid()));
$_$;

CREATE TABLE public.tours (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    agency_id uuid,
    category text NOT NULL,
    type text NOT NULL,
    title text NOT NULL,
    place text NOT NULL,
    duration text NOT NULL,
    price numeric(10,2),
    rating numeric(2,1),
    reviews integer DEFAULT 0 NOT NULL,
    badge text,
    langs text,
    agency_name text,
    source_url text,
    images text[] DEFAULT '{}'::text[] NOT NULL,
    lat double precision NOT NULL,
    lng double precision NOT NULL,
    free_cancel boolean DEFAULT true NOT NULL,
    group_size text,
    meeting text,
    description text,
    highlights text[] DEFAULT '{}'::text[] NOT NULL,
    includes text[] DEFAULT '{}'::text[] NOT NULL,
    i18n jsonb DEFAULT '{}'::jsonb NOT NULL,
    published boolean DEFAULT false NOT NULL,
    sort integer DEFAULT 100 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    reject_reason text,
    submitted_at timestamp with time zone,
    published_once boolean DEFAULT false NOT NULL,
    itinerary jsonb DEFAULT '[]'::jsonb NOT NULL,
    approved_hash text,
    CONSTRAINT tours_category_check CHECK ((category = ANY (ARRAY['practices'::text, 'tours'::text, 'food'::text, 'culture'::text, 'nature'::text, 'trips'::text, 'trekking'::text]))),
    CONSTRAINT tours_itinerary_check CHECK (((jsonb_typeof(itinerary) = 'array'::text) AND (jsonb_array_length(itinerary) <= 30))),
    CONSTRAINT tours_price_check CHECK ((price >= (0)::numeric)),
    CONSTRAINT tours_rating_check CHECK (((rating >= (0)::numeric) AND (rating <= (5)::numeric))),
    CONSTRAINT tours_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'review'::text, 'published'::text, 'rejected'::text, 'hidden'::text])))
);

CREATE FUNCTION public.agencies(public.tours) RETURNS SETOF public.agency_cards
    LANGUAGE sql STABLE SECURITY DEFINER ROWS 1
    SET search_path TO 'public'
    AS $_$
  select * from public.agency_cards c where c.id = $1.agency_id
    and (c.status = 'approved' or public.is_admin()
         or exists (select 1 from public.agencies a where a.id = c.id and a.owner_user_id = auth.uid()));
$_$;

CREATE FUNCTION public.agency_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if public.is_trusted() then
    new.verified := new.status = 'approved';
    if tg_op = 'INSERT' or new.status is distinct from old.status then new.reviewed_at := now(); end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.verified := false;
    new.reject_reason := null;
    new.reviewed_at := null;
    return new;
  end if;
  if old.status = 'blocked' then raise exception 'agency blocked'; end if;
  new.status := old.status;
  new.verified := old.verified;
  new.reject_reason := old.reject_reason;
  new.reviewed_at := old.reviewed_at;
  new.owner_user_id := old.owner_user_id;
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

CREATE FUNCTION public.approved_agency_ids() RETURNS SETOF uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select id from public.agencies where status = 'approved';
$$;

CREATE FUNCTION public.booking_fill() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
end $$;

CREATE FUNCTION public.booking_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
    -- причину отказа требует экран кабинета; база не требует, чтобы старая версия кабинета не ломалась
  end if;
  return new;
end $$;

CREATE FUNCTION public.booking_notify() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare t text; ag text; src text;
begin
  select title, agency_name, source_url into t, ag, src from public.tours where id = new.tour_id;
  if tg_op = 'INSERT' then
    if new.agency_id is not null then
      insert into public.booking_events (booking_id, to_agency, kind, payload)
      values (new.id, new.agency_id, 'new', jsonb_build_object('tour', t, 'date', new.date, 'time', new.start_time, 'guests', new.guests));
    else
      insert into public.booking_events (booking_id, to_user, kind, payload)
      select new.id, ad.user_id, 'lead',
             jsonb_build_object('tour', t, 'date', new.date, 'time', new.start_time, 'guests', new.guests, 'name', new.name,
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
end $$;

CREATE FUNCTION public.booking_rate_limit() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare oldest timestamptz;
begin
  if auth.uid() is null then return new; end if;
  -- 20-я с конца заявка за последние 10 минут: пока она не «состарится», новые не принимаем
  select created_at into oldest from public.booking_requests
  where user_id = auth.uid() and created_at > now() - interval '10 minutes'
  order by created_at desc offset 19 limit 1;
  if oldest is not null then
    raise exception 'rate_limited:%', greatest(1, ceil(extract(epoch from (oldest + interval '10 minutes' - now())) / 60))::int
      using errcode = 'P0001';
  end if;
  return new;
end $$;

CREATE FUNCTION public.can_see_booking(p_booking uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.booking_requests b
     where b.id = p_booking
       and (b.user_id = auth.uid()
            or b.agency_id in (select public.my_live_agencies())
            or b.guide_id in (select public.my_guide_ids())
            or public.is_admin()));
$$;

CREATE FUNCTION public.cancel_booking(p_code text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is null then return false; end if;
  update public.booking_requests
     set status = 'cancelled'
   where code = p_code and user_id = auth.uid() and paid_at is null
     and status in ('pending','confirmed');
  return found;
end $$;

CREATE FUNCTION public.chat_read_state(p_booking uuid) RETURNS TABLE(tourist_read_at timestamp with time zone, agency_read_at timestamp with time zone)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select b.tourist_read_at, b.agency_read_at from public.booking_requests b
   where b.id = p_booking and public.can_see_booking(b.id);
$$;

CREATE FUNCTION public.claim_guide() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare u auth.users; n int; av text;
begin
  select * into u from auth.users where id = auth.uid();
  if not found then return 0; end if;
  select avatar_url into av from public.profiles where id = u.id;
  perform set_config('viamia.claiming', '1', true);
  update public.guides set user_id = u.id, photo_url = coalesce(av, photo_url)
   where user_id is null
     and ((u.email is not null and email = lower(u.email))
       or (u.phone is not null and u.phone <> '' and regexp_replace(coalesce(phone, ''), '\D', '', 'g') = regexp_replace(u.phone, '\D', '', 'g')));
  get diagnostics n = row_count;
  perform set_config('viamia.claiming', '', true);
  return n;
end $$;

CREATE TABLE public.booking_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    booking_id uuid NOT NULL,
    sender_id uuid,
    from_agency boolean DEFAULT false NOT NULL,
    body text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    from_guide boolean DEFAULT false NOT NULL,
    reply_to uuid,
    edited_at timestamp with time zone,
    deleted_at timestamp with time zone,
    reactions jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT booking_messages_body_check CHECK (((char_length(btrim(body)) >= 1) AND (char_length(btrim(body)) <= 2000)))
);

CREATE FUNCTION public.delete_booking_message(p_id uuid) RETURNS public.booking_messages
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare r public.booking_messages;
begin
  update public.booking_messages set body = '—', deleted_at = now(), reactions = '{}'::jsonb
   where id = p_id and sender_id = auth.uid() and deleted_at is null
  returning * into r;
  if not found then raise exception 'cannot delete'; end if;
  return r;
end $$;

CREATE FUNCTION public.delete_my_account() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.agencies where owner_user_id = uid) then raise exception 'agency_owner'; end if;
  if exists (select 1 from public.admins where user_id = uid) then raise exception 'admin'; end if;
  delete from auth.users where id = uid;
end;
$$;

CREATE FUNCTION public.drop_native_push(p_token text) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  delete from public.native_push_tokens where token = p_token and user_id = auth.uid();
$$;

CREATE FUNCTION public.drop_push(p_endpoint text) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

CREATE FUNCTION public.edit_booking_message(p_id uuid, p_body text) RETURNS public.booking_messages
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare r public.booking_messages;
begin
  update public.booking_messages m set body = btrim(p_body), edited_at = now()
   where m.id = p_id and m.sender_id = auth.uid() and m.deleted_at is null
     and exists (select 1 from public.booking_requests b where b.id = m.booking_id and b.status in ('pending','confirmed','done'))
  returning * into r;
  if not found then raise exception 'cannot edit'; end if;
  return r;
end $$;

CREATE FUNCTION public.event_push() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform net.http_post(
    url := 'https://wksvdvqxixyjguvbcqza.supabase.co/functions/v1/push-send',
    body := jsonb_build_object('event_id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 5000
  );
  return new;
exception when others then
  return new; -- push не должен ломать бронь и чат
end $$;

CREATE FUNCTION public.expire_stale_bookings() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare n integer;
begin
  update public.booking_requests set status = 'expired'
   where status = 'pending'
     and (created_at < now() - interval '24 hours' or date < (now() at time zone 'Asia/Bishkek')::date);
  get diagnostics n = row_count;
  return n;
end $$;

CREATE FUNCTION public.guide_link_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if current_setting('viamia.claiming', true) = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := null;
  elsif new.email is distinct from old.email or new.phone is distinct from old.phone then
    new.user_id := null;
  else
    new.user_id := old.user_id;
  end if;
  new.email := nullif(lower(btrim(new.email)), '');
  return new;
end $$;

CREATE FUNCTION public.guide_notify() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare gu uuid; t text;
begin
  select title into t from public.tours where id = new.tour_id;
  if old.status = 'confirmed' and old.guide_id is not null
     and (new.status = 'cancelled' or new.guide_id is distinct from old.guide_id) then
    select user_id into gu from public.guides where id = old.guide_id and active and user_id is not null;
    if gu is not null then
      insert into public.booking_events (booking_id, to_user, kind, payload)
      values (new.id, gu, 'cancelled', jsonb_build_object('tour', t, 'date', new.date));
    end if;
  end if;
  if new.status <> 'confirmed' or new.guide_id is null then return new; end if;
  if new.guide_id is not distinct from old.guide_id and old.status = 'confirmed'
     and new.meet_at is not distinct from old.meet_at then return new; end if;
  select user_id into gu from public.guides where id = new.guide_id and active and user_id is not null;
  if gu is null then return new; end if;
  insert into public.booking_events (booking_id, to_user, kind, payload)
  values (new.id, gu, 'assigned', jsonb_build_object('tour', t, 'date', new.date,
          'time', to_char(new.meet_at at time zone 'Asia/Bishkek', 'HH24:MI'), 'guests', new.guests));
  return new;
end $$;

CREATE FUNCTION public.guide_photo_sync() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.avatar_url is not null and new.avatar_url is distinct from old.avatar_url then
    update public.guides set photo_url = new.avatar_url where user_id = new.id;
  end if;
  return new;
end $$;

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;

CREATE FUNCTION public.is_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

CREATE FUNCTION public.is_trusted() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(auth.role(), '') not in ('anon', 'authenticated') or public.is_admin();
$$;

CREATE FUNCTION public.mark_chat_read(p_booking uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update public.booking_requests set tourist_read_at = now()
   where id = p_booking and user_id = auth.uid();
  update public.booking_requests set agency_read_at = now()
   where id = p_booking and (agency_id in (select public.my_live_agencies())
                          or guide_id in (select public.my_guide_ids()));
end $$;

CREATE FUNCTION public.mark_events_read() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  update public.booking_events set read_at = now()
   where read_at is null
     and (to_user = auth.uid() or to_agency in (select public.my_live_agencies()));
$$;

CREATE FUNCTION public.message_fill() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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

CREATE FUNCTION public.message_notify() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare b public.booking_requests; gu uuid;
begin
  select * into b from public.booking_requests where id = new.booking_id;
  if new.from_agency then
    if b.user_id is not null then
      insert into public.booking_events (booking_id, to_user, kind, payload)
      values (b.id, b.user_id, 'message', jsonb_build_object('text', left(new.body, 140)));
    end if;
  else
    if b.agency_id is not null then
      insert into public.booking_events (booking_id, to_agency, kind, payload)
      values (b.id, b.agency_id, 'message', jsonb_build_object('text', left(new.body, 140), 'name', b.name));
    end if;
    select user_id into gu from public.guides where id = b.guide_id and active and user_id is not null;
    if gu is not null then
      insert into public.booking_events (booking_id, to_user, kind, payload)
      values (b.id, gu, 'guide_message', jsonb_build_object('text', left(new.body, 140), 'name', b.name));
    end if;
  end if;
  return new;
end $$;

CREATE FUNCTION public.my_agency_folder(path text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (select 1 from public.agencies
                  where owner_user_id = auth.uid() and status <> 'blocked'
                    and id::text = split_part(path, '/', 1));
$$;

CREATE FUNCTION public.my_guide_ids() RETURNS SETOF uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select g.id from public.guides g join public.agencies a on a.id = g.agency_id
   where g.user_id = auth.uid() and g.active and a.status <> 'blocked';
$$;

CREATE FUNCTION public.my_live_agencies() RETURNS SETOF uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select id from public.agencies where owner_user_id = auth.uid() and status <> 'blocked';
$$;

CREATE FUNCTION public.my_trip(p_booking uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare b public.booking_requests; g public.guides; a public.agencies; r jsonb;
begin
  select * into b from public.booking_requests where id = p_booking and user_id = auth.uid();
  if not found then return null; end if;
  r := jsonb_build_object('id', b.id, 'status', b.status, 'meet_at', b.meet_at, 'note', b.agency_note,
                          'decline_reason', b.decline_reason, 'updated_at', b.updated_at,
                          'unread', (select count(*) from public.booking_messages m
                                      where m.booking_id = b.id and m.from_agency
                                        and m.created_at > coalesce(b.tourist_read_at, 'epoch')));
  if b.status in ('confirmed','done') then
    select * into a from public.agencies where id = b.agency_id;
    if found then
      r := r || jsonb_build_object('agency', jsonb_build_object('name', a.name, 'phone', a.phone, 'telegram', a.telegram));
    end if;
    select * into g from public.guides where id = b.guide_id;
    if found then
      r := r || jsonb_build_object('guide', jsonb_build_object('name', g.name, 'photo_url', g.photo_url, 'langs', g.langs,
                                                              'phone', case when g.show_phone then g.phone end));
    end if;
  end if;
  return r;
end $$;

CREATE FUNCTION public.nearby_blocked(other uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.nearby_blocks
    where (user_id = auth.uid() and blocked_id = other) or (user_id = other and blocked_id = auth.uid())
  );
$$;

CREATE FUNCTION public.nearby_fill() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare p record;
begin
  new.user_id := auth.uid();
  select name, avatar_url into p from public.profiles where id = new.user_id;
  new.name := left(p.name, 60);
  new.avatar_url := p.avatar_url;
  new.lat := round(new.lat / 0.001) * 0.001;     -- ~100 м
  new.lng := round(new.lng / 0.00125) * 0.00125; -- ~100 м на широте Оша
  new.until := now() + interval '15 minutes'; -- живая метка: без обновлений пропадает
  new.updated_at := now();
  return new;
end $$;

CREATE FUNCTION public.nearby_messages_fill() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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

CREATE FUNCTION public.nearby_visible() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (select 1 from public.nearby_presence where user_id = auth.uid() and until > now());
$$;

CREATE FUNCTION public.react_booking_message(p_id uuid, p_emoji text) RETURNS public.booking_messages
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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

CREATE FUNCTION public.remind_stale_bookings() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare r record; n integer := 0; p jsonb;
begin
  if extract(hour from now() at time zone 'Asia/Bishkek') not between 8 and 21 then return 0; end if;
  for r in
    select b.id, b.agency_id, b.date, b.start_time, b.guests, t.title, a.name as agency, e.sent,
           greatest(1, floor(extract(epoch from (b.created_at + interval '24 hours' - now())) / 3600))::int as hours_left
      from public.booking_requests b
      join public.tours t on t.id = b.tour_id
      join public.agencies a on a.id = b.agency_id
      cross join lateral (select count(*) as sent, max(created_at) as last
                            from public.booking_events where booking_id = b.id and kind = 'reminder') e
     where b.status = 'pending' and b.created_at > now() - interval '24 hours'
       and ((e.sent = 0 and b.created_at < now() - interval '3 hours')
         or (e.sent = 1 and b.created_at < now() - interval '18 hours' and e.last < now() - interval '3 hours'))
  loop
    p := jsonb_build_object('tour', r.title, 'date', r.date, 'time', r.start_time, 'guests', r.guests,
                            'left', r.hours_left, 'agency', r.agency);
    insert into public.booking_events (booking_id, to_agency, kind, payload) values (r.id, r.agency_id, 'reminder', p);
    if r.sent = 1 then
      insert into public.booking_events (booking_id, to_user, kind, payload)
      select r.id, ad.user_id, 'stale', p from public.admins ad;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

CREATE FUNCTION public.save_native_push(p_token text, p_platform text, p_lang text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into public.native_push_tokens (token, user_id, platform, lang)
  values (p_token, auth.uid(), p_platform, coalesce(nullif(p_lang, ''), 'ru'))
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform,
        lang = excluded.lang, updated_at = now();
end $$;

CREATE FUNCTION public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_lang text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth, lang)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, coalesce(nullif(p_lang, ''), 'ru'))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        lang = excluded.lang, updated_at = now();
end $$;

CREATE FUNCTION public.touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
begin
  new.updated_at := now();
  return new;
end $$;

CREATE FUNCTION public.tour_content_hash(t public.tours) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  select md5(jsonb_build_array(t.title, t.description, t.price, t.images, t.place, t.type, t.category,
    t.duration, t.meeting, t.highlights, t.includes, t.lat, t.lng, t.i18n, t.langs, t.group_size,
    t.free_cancel, t.itinerary)::text);
$$;

CREATE FUNCTION public.tour_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare a public.agencies;
begin
  if public.is_trusted() then
    new.published := new.status = 'published';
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
    new.i18n := null; -- переводы ставит только админ: их не видно в проверке
    if new.status not in ('draft','review') then new.status := 'draft'; end if;
  else
    new.rating := old.rating; new.reviews := old.reviews; new.badge := old.badge; new.sort := old.sort;
    new.agency_id := old.agency_id;
    new.reject_reason := old.reject_reason;
    new.published_once := old.published_once;
    new.approved_hash := old.approved_hash;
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
    new.submitted_at := now();
    new.reject_reason := null;
  end if;
  new.published := new.status = 'published';
  return new;
end $$;

CREATE FUNCTION public.tour_reviews_fill() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  new.user_id := auth.uid();
  new.updated_at := now();
  if tg_op = 'UPDATE' then new.created_at := old.created_at; new.tour_id := old.tour_id; end if;
  return new;
end $$;

CREATE TABLE public.admins (
    user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.booking_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    booking_id uuid NOT NULL,
    to_user uuid,
    to_agency uuid,
    kind text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    read_at timestamp with time zone,
    pushed_at timestamp with time zone,
    CONSTRAINT booking_events_check CHECK (((to_user IS NOT NULL) OR (to_agency IS NOT NULL)))
);

CREATE TABLE public.booking_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    tour_id text NOT NULL,
    agency_id uuid,
    user_id uuid,
    date date NOT NULL,
    guests integer NOT NULL,
    name text NOT NULL,
    contact text NOT NULL,
    total_usd numeric(10,2),
    lang text,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    guide_id uuid,
    meet_at timestamp with time zone,
    agency_note text,
    decline_reason text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    tourist_read_at timestamp with time zone,
    agency_read_at timestamp with time zone,
    paid_at timestamp with time zone,
    paid_amount numeric,
    paid_currency text,
    payment_id text,
    start_time text,
    CONSTRAINT booking_requests_code_check CHECK (((char_length(code) >= 6) AND (char_length(code) <= 32))),
    CONSTRAINT booking_requests_contact_check CHECK (((char_length(contact) >= 5) AND (char_length(contact) <= 120))),
    CONSTRAINT booking_requests_guests_check CHECK (((guests >= 1) AND (guests <= 20))),
    CONSTRAINT booking_requests_name_check CHECK (((char_length(name) >= 2) AND (char_length(name) <= 80))),
    CONSTRAINT booking_requests_note_check CHECK ((((agency_note IS NULL) OR (char_length(agency_note) <= 1000)) AND ((decline_reason IS NULL) OR (char_length(decline_reason) <= 300)))),
    CONSTRAINT booking_requests_start_time_check CHECK (((start_time IS NULL) OR (start_time ~ '^([01]\d|2[0-3]):[0-5]\d$'::text))),
    CONSTRAINT booking_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'declined'::text, 'cancelled'::text, 'done'::text, 'expired'::text])))
);

CREATE TABLE public.facts (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    title text NOT NULL,
    emoji text,
    short text,
    image text,
    tag text,
    body text[] DEFAULT '{}'::text[] NOT NULL,
    points text[] DEFAULT '{}'::text[] NOT NULL,
    link_label text,
    link_tab text,
    exp_id text,
    i18n jsonb DEFAULT '{}'::jsonb NOT NULL,
    published boolean DEFAULT false NOT NULL,
    sort integer DEFAULT 100 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.native_push_tokens (
    token text NOT NULL,
    user_id uuid NOT NULL,
    platform text NOT NULL,
    lang text DEFAULT 'ru'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT native_push_tokens_check CHECK ((((length(token) >= 20) AND (length(token) <= 4096)) AND (length(lang) <= 5))),
    CONSTRAINT native_push_tokens_platform_check CHECK ((platform = ANY (ARRAY['android'::text, 'ios'::text])))
);

CREATE TABLE public.nearby_blocks (
    user_id uuid DEFAULT auth.uid() NOT NULL,
    blocked_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.nearby_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    from_id uuid DEFAULT auth.uid() NOT NULL,
    to_id uuid NOT NULL,
    from_name text,
    from_avatar text,
    to_name text,
    to_avatar text,
    body text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT nearby_messages_body_check CHECK (((char_length(btrim(body)) >= 1) AND (char_length(btrim(body)) <= 500)))
);

CREATE TABLE public.nearby_presence (
    user_id uuid DEFAULT auth.uid() NOT NULL,
    name text,
    avatar_url text,
    lat double precision NOT NULL,
    lng double precision NOT NULL,
    until timestamp with time zone NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT nearby_presence_lat_check CHECK (((lat >= ('-90'::integer)::double precision) AND (lat <= (90)::double precision))),
    CONSTRAINT nearby_presence_lng_check CHECK (((lng >= ('-180'::integer)::double precision) AND (lng <= (180)::double precision)))
);

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    saved text[] DEFAULT '{}'::text[] NOT NULL,
    route text[] DEFAULT '{}'::text[] NOT NULL,
    name text,
    contact text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    avatar_url text,
    CONSTRAINT profiles_settings_check CHECK (((jsonb_typeof(settings) = 'object'::text) AND (pg_column_size(settings) < 4096)))
);

CREATE TABLE public.push_subscriptions (
    endpoint text NOT NULL,
    user_id uuid NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    lang text DEFAULT 'ru'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT push_subscriptions_check CHECK (((length(p256dh) < 200) AND (length(auth) < 100) AND (length(lang) <= 5))),
    CONSTRAINT push_subscriptions_endpoint_check CHECK (((endpoint ~~ 'https://%'::text) AND (length(endpoint) < 1000)))
);

CREATE TABLE public.tour_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tour_id text NOT NULL,
    user_id uuid DEFAULT auth.uid() NOT NULL,
    author_name text,
    rating integer NOT NULL,
    body text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT tour_reviews_author_name_check CHECK (((author_name IS NULL) OR (char_length(author_name) <= 60))),
    CONSTRAINT tour_reviews_body_check CHECK (((char_length(btrim(body)) >= 3) AND (char_length(btrim(body)) <= 1000))),
    CONSTRAINT tour_reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);

--
-- Data for Name: admins; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: agencies; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: booking_events; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: booking_messages; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: booking_requests; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: facts; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: guides; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: native_push_tokens; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: nearby_blocks; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: nearby_messages; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: nearby_presence; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: profiles; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: push_subscriptions; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: tour_reviews; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: tours; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admins
    ADD CONSTRAINT admins_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.agencies
    ADD CONSTRAINT agencies_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.booking_events
    ADD CONSTRAINT booking_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.booking_messages
    ADD CONSTRAINT booking_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.booking_requests
    ADD CONSTRAINT booking_requests_code_key UNIQUE (code);

ALTER TABLE ONLY public.booking_requests
    ADD CONSTRAINT booking_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.facts
    ADD CONSTRAINT facts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.guides
    ADD CONSTRAINT guides_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.native_push_tokens
    ADD CONSTRAINT native_push_tokens_pkey PRIMARY KEY (token);

ALTER TABLE ONLY public.nearby_blocks
    ADD CONSTRAINT nearby_blocks_pkey PRIMARY KEY (user_id, blocked_id);

ALTER TABLE ONLY public.nearby_messages
    ADD CONSTRAINT nearby_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.nearby_presence
    ADD CONSTRAINT nearby_presence_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (endpoint);

ALTER TABLE ONLY public.tour_reviews
    ADD CONSTRAINT tour_reviews_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tour_reviews
    ADD CONSTRAINT tour_reviews_tour_id_user_id_key UNIQUE (tour_id, user_id);

ALTER TABLE ONLY public.tours
    ADD CONSTRAINT tours_pkey PRIMARY KEY (id);

CREATE UNIQUE INDEX agencies_one_per_owner ON public.agencies USING btree (owner_user_id);

CREATE INDEX agencies_owner_idx ON public.agencies USING btree (owner_user_id);

CREATE INDEX booking_agency_idx ON public.booking_requests USING btree (agency_id, created_at DESC);

CREATE INDEX booking_events_agency_idx ON public.booking_events USING btree (to_agency, created_at DESC);

CREATE INDEX booking_events_booking_idx ON public.booking_events USING btree (booking_id);

CREATE INDEX booking_events_user_idx ON public.booking_events USING btree (to_user, created_at DESC);

CREATE INDEX booking_messages_idx ON public.booking_messages USING btree (booking_id, created_at);

CREATE INDEX booking_messages_sender_idx ON public.booking_messages USING btree (sender_id);

CREATE UNIQUE INDEX booking_no_dup ON public.booking_requests USING btree (user_id, tour_id, date) WHERE (status = ANY (ARRAY['pending'::text, 'confirmed'::text]));

CREATE INDEX booking_requests_guide_idx ON public.booking_requests USING btree (guide_id);

CREATE INDEX booking_requests_tour_idx ON public.booking_requests USING btree (tour_id);

CREATE INDEX booking_user_idx ON public.booking_requests USING btree (user_id, created_at DESC);

CREATE INDEX facts_exp_idx ON public.facts USING btree (exp_id);

CREATE INDEX guides_agency_idx ON public.guides USING btree (agency_id);

CREATE INDEX guides_user_idx ON public.guides USING btree (user_id);

CREATE INDEX native_push_tokens_user_idx ON public.native_push_tokens USING btree (user_id);

CREATE INDEX nearby_messages_age_idx ON public.nearby_messages USING btree (created_at);

CREATE INDEX nearby_messages_from_idx ON public.nearby_messages USING btree (from_id, created_at DESC);

CREATE INDEX nearby_messages_to_idx ON public.nearby_messages USING btree (to_id, created_at DESC);

CREATE INDEX nearby_presence_until_idx ON public.nearby_presence USING btree (until);

CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions USING btree (user_id);

CREATE INDEX tour_reviews_tour_idx ON public.tour_reviews USING btree (tour_id, created_at DESC);

CREATE INDEX tours_agency_idx ON public.tours USING btree (agency_id);

CREATE INDEX tours_published_idx ON public.tours USING btree (published, sort);

CREATE INDEX tours_status_idx ON public.tours USING btree (status, submitted_at);

CREATE TRIGGER agency_guard BEFORE INSERT OR UPDATE ON public.agencies FOR EACH ROW EXECUTE FUNCTION public.agency_guard();

CREATE TRIGGER booking_fill BEFORE INSERT ON public.booking_requests FOR EACH ROW EXECUTE FUNCTION public.booking_fill();

CREATE TRIGGER booking_guard BEFORE UPDATE ON public.booking_requests FOR EACH ROW EXECUTE FUNCTION public.booking_guard();

CREATE TRIGGER booking_notify AFTER INSERT OR UPDATE ON public.booking_requests FOR EACH ROW EXECUTE FUNCTION public.booking_notify();

CREATE TRIGGER booking_rate_limit BEFORE INSERT ON public.booking_requests FOR EACH ROW EXECUTE FUNCTION public.booking_rate_limit();

CREATE TRIGGER event_push AFTER INSERT ON public.booking_events FOR EACH ROW EXECUTE FUNCTION public.event_push();

CREATE TRIGGER guide_link_guard BEFORE INSERT OR UPDATE ON public.guides FOR EACH ROW EXECUTE FUNCTION public.guide_link_guard();

CREATE TRIGGER guide_notify AFTER UPDATE ON public.booking_requests FOR EACH ROW EXECUTE FUNCTION public.guide_notify();

CREATE TRIGGER guide_photo_sync AFTER UPDATE OF avatar_url ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guide_photo_sync();

CREATE TRIGGER message_fill BEFORE INSERT ON public.booking_messages FOR EACH ROW EXECUTE FUNCTION public.message_fill();

CREATE TRIGGER message_notify AFTER INSERT ON public.booking_messages FOR EACH ROW EXECUTE FUNCTION public.message_notify();

CREATE TRIGGER nearby_fill BEFORE INSERT OR UPDATE ON public.nearby_presence FOR EACH ROW EXECUTE FUNCTION public.nearby_fill();

CREATE TRIGGER nearby_messages_fill BEFORE INSERT ON public.nearby_messages FOR EACH ROW EXECUTE FUNCTION public.nearby_messages_fill();

CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER tour_guard BEFORE INSERT OR UPDATE ON public.tours FOR EACH ROW EXECUTE FUNCTION public.tour_guard();

CREATE TRIGGER tour_reviews_fill BEFORE INSERT OR UPDATE ON public.tour_reviews FOR EACH ROW EXECUTE FUNCTION public.tour_reviews_fill();

CREATE TRIGGER tours_touch BEFORE UPDATE ON public.tours FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE ONLY public.admins
    ADD CONSTRAINT admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.agencies
    ADD CONSTRAINT agencies_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.booking_events
    ADD CONSTRAINT booking_events_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES public.booking_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.booking_events
    ADD CONSTRAINT booking_events_to_agency_fkey FOREIGN KEY (to_agency) REFERENCES public.agencies(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.booking_events
    ADD CONSTRAINT booking_events_to_user_fkey FOREIGN KEY (to_user) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.booking_messages
    ADD CONSTRAINT booking_messages_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES public.booking_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.booking_messages
    ADD CONSTRAINT booking_messages_reply_to_fkey FOREIGN KEY (reply_to) REFERENCES public.booking_messages(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.booking_messages
    ADD CONSTRAINT booking_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.booking_requests
    ADD CONSTRAINT booking_requests_agency_id_fkey FOREIGN KEY (agency_id) REFERENCES public.agencies(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.booking_requests
    ADD CONSTRAINT booking_requests_guide_id_fkey FOREIGN KEY (guide_id) REFERENCES public.guides(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.booking_requests
    ADD CONSTRAINT booking_requests_tour_id_fkey FOREIGN KEY (tour_id) REFERENCES public.tours(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.booking_requests
    ADD CONSTRAINT booking_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.facts
    ADD CONSTRAINT facts_exp_id_fkey FOREIGN KEY (exp_id) REFERENCES public.tours(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.guides
    ADD CONSTRAINT guides_agency_id_fkey FOREIGN KEY (agency_id) REFERENCES public.agencies(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.guides
    ADD CONSTRAINT guides_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.native_push_tokens
    ADD CONSTRAINT native_push_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.nearby_blocks
    ADD CONSTRAINT nearby_blocks_blocked_id_fkey FOREIGN KEY (blocked_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.nearby_blocks
    ADD CONSTRAINT nearby_blocks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.nearby_messages
    ADD CONSTRAINT nearby_messages_from_id_fkey FOREIGN KEY (from_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.nearby_messages
    ADD CONSTRAINT nearby_messages_to_id_fkey FOREIGN KEY (to_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.nearby_presence
    ADD CONSTRAINT nearby_presence_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tour_reviews
    ADD CONSTRAINT tour_reviews_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tours
    ADD CONSTRAINT tours_agency_id_fkey FOREIGN KEY (agency_id) REFERENCES public.agencies(id) ON DELETE CASCADE;

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

CREATE POLICY admins_self ON public.admins FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;

CREATE POLICY agencies_admin ON public.agencies FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY agencies_insert_own ON public.agencies FOR INSERT TO authenticated WITH CHECK (((owner_user_id = ( SELECT auth.uid() AS uid)) AND (verified = false)));

CREATE POLICY agencies_read ON public.agencies FOR SELECT TO authenticated USING (((owner_user_id = ( SELECT auth.uid() AS uid)) OR public.is_admin()));

CREATE POLICY agencies_update_own ON public.agencies FOR UPDATE TO authenticated USING ((owner_user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_user_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.booking_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY booking_insert ON public.booking_requests FOR INSERT TO authenticated WITH CHECK (true);

ALTER TABLE public.booking_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY booking_read_admin ON public.booking_requests FOR SELECT TO authenticated USING (public.is_admin());

CREATE POLICY booking_read_agency ON public.booking_requests FOR SELECT TO authenticated USING ((agency_id IN ( SELECT public.my_live_agencies() AS my_live_agencies)));

CREATE POLICY booking_read_guide ON public.booking_requests FOR SELECT TO authenticated USING ((guide_id IN ( SELECT public.my_guide_ids() AS my_guide_ids)));

CREATE POLICY booking_read_own ON public.booking_requests FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.booking_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY booking_update_agency ON public.booking_requests FOR UPDATE TO authenticated USING ((agency_id IN ( SELECT public.my_live_agencies() AS my_live_agencies))) WITH CHECK ((agency_id IN ( SELECT public.my_live_agencies() AS my_live_agencies)));

CREATE POLICY events_read ON public.booking_events FOR SELECT TO authenticated USING (((to_user = ( SELECT auth.uid() AS uid)) OR (to_agency IN ( SELECT public.my_live_agencies() AS my_live_agencies))));

ALTER TABLE public.facts ENABLE ROW LEVEL SECURITY;

CREATE POLICY facts_read ON public.facts FOR SELECT USING (published);

ALTER TABLE public.guides ENABLE ROW LEVEL SECURITY;

CREATE POLICY guides_admin ON public.guides FOR SELECT TO authenticated USING (public.is_admin());

CREATE POLICY guides_own ON public.guides TO authenticated USING ((agency_id IN ( SELECT public.my_live_agencies() AS my_live_agencies))) WITH CHECK ((agency_id IN ( SELECT public.my_live_agencies() AS my_live_agencies)));

CREATE POLICY guides_self ON public.guides FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY messages_read ON public.booking_messages FOR SELECT TO authenticated USING (public.can_see_booking(booking_id));

CREATE POLICY messages_write ON public.booking_messages FOR INSERT TO authenticated WITH CHECK (public.can_see_booking(booking_id));

CREATE POLICY native_push_own_read ON public.native_push_tokens FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.native_push_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.nearby_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY nearby_blocks_own ON public.nearby_blocks TO authenticated USING ((user_id = auth.uid())) WITH CHECK (((user_id = auth.uid()) AND (blocked_id <> auth.uid())));

CREATE POLICY nearby_delete ON public.nearby_presence FOR DELETE TO authenticated USING ((user_id = auth.uid()));

CREATE POLICY nearby_insert ON public.nearby_presence FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid()));

ALTER TABLE public.nearby_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY nearby_messages_insert ON public.nearby_messages FOR INSERT TO authenticated WITH CHECK (((from_id = auth.uid()) AND (to_id <> auth.uid()) AND public.nearby_visible() AND (EXISTS ( SELECT 1
   FROM public.nearby_presence p
  WHERE ((p.user_id = nearby_messages.to_id) AND (p.until > now())))) AND (NOT public.nearby_blocked(to_id))));

CREATE POLICY nearby_messages_read ON public.nearby_messages FOR SELECT TO authenticated USING ((((auth.uid() = from_id) OR (auth.uid() = to_id)) AND (created_at > (now() - '1 day'::interval))));

ALTER TABLE public.nearby_presence ENABLE ROW LEVEL SECURITY;

CREATE POLICY nearby_read ON public.nearby_presence FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR ((until > now()) AND public.nearby_visible() AND (NOT public.nearby_blocked(user_id)))));

CREATE POLICY nearby_update ON public.nearby_presence FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_own ON public.profiles TO authenticated USING ((id = ( SELECT auth.uid() AS uid))) WITH CHECK ((id = ( SELECT auth.uid() AS uid)));

CREATE POLICY push_own_read ON public.push_subscriptions FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.tour_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY tour_reviews_delete ON public.tour_reviews FOR DELETE TO authenticated USING ((user_id = auth.uid()));

CREATE POLICY tour_reviews_insert ON public.tour_reviews FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid()));

CREATE POLICY tour_reviews_read ON public.tour_reviews FOR SELECT USING (true);

CREATE POLICY tour_reviews_update ON public.tour_reviews FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

ALTER TABLE public.tours ENABLE ROW LEVEL SECURITY;

CREATE POLICY tours_admin ON public.tours TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY tours_read ON public.tours FOR SELECT USING (((published AND ((agency_id IS NULL) OR (agency_id IN ( SELECT public.approved_agency_ids() AS approved_agency_ids)))) OR (agency_id IN ( SELECT agencies.id
   FROM public.agencies
  WHERE (agencies.owner_user_id = ( SELECT auth.uid() AS uid)))) OR (EXISTS ( SELECT 1
   FROM public.booking_requests br
  WHERE ((br.tour_id = tours.id) AND (br.user_id = ( SELECT auth.uid() AS uid))))) OR public.is_admin()));

CREATE POLICY tours_write_own ON public.tours TO authenticated USING ((agency_id IN ( SELECT agencies.id
   FROM public.agencies
  WHERE (agencies.owner_user_id = ( SELECT auth.uid() AS uid))))) WITH CHECK ((agency_id IN ( SELECT agencies.id
   FROM public.agencies
  WHERE (agencies.owner_user_id = ( SELECT auth.uid() AS uid)))));

GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.agencies TO anon;
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.agencies TO authenticated;

GRANT SELECT(id) ON TABLE public.agencies TO anon;

GRANT UPDATE(name) ON TABLE public.agencies TO authenticated;
GRANT SELECT(name) ON TABLE public.agencies TO anon;

GRANT UPDATE(phone) ON TABLE public.agencies TO authenticated;

GRANT UPDATE(telegram) ON TABLE public.agencies TO authenticated;

GRANT SELECT(verified) ON TABLE public.agencies TO anon;

GRANT UPDATE(logo_url) ON TABLE public.agencies TO authenticated;
GRANT SELECT(logo_url) ON TABLE public.agencies TO anon;

GRANT SELECT(owner_user_id) ON TABLE public.agencies TO anon;

GRANT SELECT(created_at) ON TABLE public.agencies TO anon;

GRANT UPDATE(status) ON TABLE public.agencies TO authenticated;
GRANT SELECT(status) ON TABLE public.agencies TO anon;

GRANT UPDATE(legal_name) ON TABLE public.agencies TO authenticated;

GRANT UPDATE(inn) ON TABLE public.agencies TO authenticated;

GRANT UPDATE(license_no) ON TABLE public.agencies TO authenticated;

GRANT UPDATE(address) ON TABLE public.agencies TO authenticated;

GRANT UPDATE(email) ON TABLE public.agencies TO authenticated;

GRANT UPDATE(website) ON TABLE public.agencies TO authenticated;
GRANT SELECT(website) ON TABLE public.agencies TO anon;

GRANT UPDATE(about) ON TABLE public.agencies TO authenticated;
GRANT SELECT(about) ON TABLE public.agencies TO anon;

GRANT UPDATE(doc_paths) ON TABLE public.agencies TO authenticated;

GRANT UPDATE(reject_reason) ON TABLE public.agencies TO authenticated;

GRANT UPDATE(founded_year) ON TABLE public.agencies TO authenticated;

GRANT UPDATE(tourists_per_year) ON TABLE public.agencies TO authenticated;

GRANT ALL ON TABLE public.guides TO anon;
GRANT ALL ON TABLE public.guides TO authenticated;

GRANT ALL ON FUNCTION public.agencies(public.guides) TO anon;
GRANT ALL ON FUNCTION public.agencies(public.guides) TO authenticated;

GRANT ALL ON TABLE public.tours TO anon;
GRANT ALL ON TABLE public.tours TO authenticated;

GRANT ALL ON FUNCTION public.agencies(public.tours) TO anon;
GRANT ALL ON FUNCTION public.agencies(public.tours) TO authenticated;

REVOKE ALL ON FUNCTION public.agency_guard() FROM PUBLIC;

GRANT ALL ON FUNCTION public.approved_agency_ids() TO anon;
GRANT ALL ON FUNCTION public.approved_agency_ids() TO authenticated;

REVOKE ALL ON FUNCTION public.booking_fill() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.booking_guard() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.booking_notify() FROM PUBLIC;

GRANT ALL ON FUNCTION public.booking_rate_limit() TO anon;
GRANT ALL ON FUNCTION public.booking_rate_limit() TO authenticated;

REVOKE ALL ON FUNCTION public.can_see_booking(p_booking uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.can_see_booking(p_booking uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.cancel_booking(p_code text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cancel_booking(p_code text) TO authenticated;

REVOKE ALL ON FUNCTION public.chat_read_state(p_booking uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.chat_read_state(p_booking uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.claim_guide() FROM PUBLIC;
GRANT ALL ON FUNCTION public.claim_guide() TO authenticated;

GRANT ALL ON TABLE public.booking_messages TO anon;
GRANT ALL ON TABLE public.booking_messages TO authenticated;

REVOKE ALL ON FUNCTION public.delete_booking_message(p_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.delete_booking_message(p_id uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC;
GRANT ALL ON FUNCTION public.delete_my_account() TO authenticated;

REVOKE ALL ON FUNCTION public.drop_native_push(p_token text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.drop_native_push(p_token text) TO authenticated;

REVOKE ALL ON FUNCTION public.drop_push(p_endpoint text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.drop_push(p_endpoint text) TO authenticated;

REVOKE ALL ON FUNCTION public.edit_booking_message(p_id uuid, p_body text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.edit_booking_message(p_id uuid, p_body text) TO authenticated;

REVOKE ALL ON FUNCTION public.event_push() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.expire_stale_bookings() FROM PUBLIC;

GRANT ALL ON FUNCTION public.guide_link_guard() TO anon;
GRANT ALL ON FUNCTION public.guide_link_guard() TO authenticated;

GRANT ALL ON FUNCTION public.guide_notify() TO anon;
GRANT ALL ON FUNCTION public.guide_notify() TO authenticated;

GRANT ALL ON FUNCTION public.guide_photo_sync() TO anon;
GRANT ALL ON FUNCTION public.guide_photo_sync() TO authenticated;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_admin() TO anon;
GRANT ALL ON FUNCTION public.is_admin() TO authenticated;

REVOKE ALL ON FUNCTION public.is_trusted() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.mark_chat_read(p_booking uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.mark_chat_read(p_booking uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.mark_events_read() FROM PUBLIC;
GRANT ALL ON FUNCTION public.mark_events_read() TO authenticated;

REVOKE ALL ON FUNCTION public.message_fill() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.message_notify() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.my_agency_folder(path text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.my_agency_folder(path text) TO authenticated;

REVOKE ALL ON FUNCTION public.my_guide_ids() FROM PUBLIC;
GRANT ALL ON FUNCTION public.my_guide_ids() TO authenticated;

REVOKE ALL ON FUNCTION public.my_live_agencies() FROM PUBLIC;
GRANT ALL ON FUNCTION public.my_live_agencies() TO authenticated;

REVOKE ALL ON FUNCTION public.my_trip(p_booking uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.my_trip(p_booking uuid) TO authenticated;

GRANT ALL ON FUNCTION public.nearby_blocked(other uuid) TO anon;
GRANT ALL ON FUNCTION public.nearby_blocked(other uuid) TO authenticated;

GRANT ALL ON FUNCTION public.nearby_fill() TO anon;
GRANT ALL ON FUNCTION public.nearby_fill() TO authenticated;

GRANT ALL ON FUNCTION public.nearby_messages_fill() TO anon;
GRANT ALL ON FUNCTION public.nearby_messages_fill() TO authenticated;

GRANT ALL ON FUNCTION public.nearby_visible() TO anon;
GRANT ALL ON FUNCTION public.nearby_visible() TO authenticated;

REVOKE ALL ON FUNCTION public.react_booking_message(p_id uuid, p_emoji text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.react_booking_message(p_id uuid, p_emoji text) TO authenticated;

REVOKE ALL ON FUNCTION public.remind_stale_bookings() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.save_native_push(p_token text, p_platform text, p_lang text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.save_native_push(p_token text, p_platform text, p_lang text) TO authenticated;

REVOKE ALL ON FUNCTION public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_lang text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_lang text) TO authenticated;

REVOKE ALL ON FUNCTION public.touch_updated_at() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.tour_content_hash(t public.tours) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.tour_guard() FROM PUBLIC;

GRANT ALL ON FUNCTION public.tour_reviews_fill() TO anon;
GRANT ALL ON FUNCTION public.tour_reviews_fill() TO authenticated;

GRANT ALL ON TABLE public.admins TO anon;
GRANT ALL ON TABLE public.admins TO authenticated;

GRANT ALL ON TABLE public.booking_events TO anon;
GRANT ALL ON TABLE public.booking_events TO authenticated;

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.booking_requests TO anon;
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.booking_requests TO authenticated;

GRANT UPDATE(status) ON TABLE public.booking_requests TO authenticated;

GRANT UPDATE(guide_id) ON TABLE public.booking_requests TO authenticated;

GRANT UPDATE(meet_at) ON TABLE public.booking_requests TO authenticated;

GRANT UPDATE(agency_note) ON TABLE public.booking_requests TO authenticated;

GRANT UPDATE(decline_reason) ON TABLE public.booking_requests TO authenticated;

GRANT ALL ON TABLE public.facts TO anon;
GRANT ALL ON TABLE public.facts TO authenticated;

GRANT ALL ON TABLE public.native_push_tokens TO anon;
GRANT ALL ON TABLE public.native_push_tokens TO authenticated;

GRANT ALL ON TABLE public.nearby_blocks TO anon;
GRANT ALL ON TABLE public.nearby_blocks TO authenticated;

GRANT ALL ON TABLE public.nearby_messages TO anon;
GRANT ALL ON TABLE public.nearby_messages TO authenticated;

GRANT ALL ON TABLE public.nearby_presence TO anon;
GRANT ALL ON TABLE public.nearby_presence TO authenticated;

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.profiles TO anon;
GRANT ALL ON TABLE public.profiles TO authenticated;

GRANT ALL ON TABLE public.push_subscriptions TO anon;
GRANT ALL ON TABLE public.push_subscriptions TO authenticated;

GRANT ALL ON TABLE public.tour_reviews TO anon;
GRANT ALL ON TABLE public.tour_reviews TO authenticated;

grant all on all tables in schema public to service_role;
grant all on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
reset check_function_bodies;
reset search_path;

-- ── вне схемы public ───────────────────────────────────────────
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;

-- живые обновления
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.booking_events, public.booking_messages, public.nearby_messages;
  end if;
end $$;

-- расписание (pg_cron)
select cron.schedule('expire-bookings', '*/15 * * * *', 'select public.expire_stale_bookings()');
select cron.schedule('remind-bookings', '5,20,35,50 * * * *', 'select public.remind_stale_bookings()');
select cron.schedule('nearby-cleanup', '7 * * * *', $$
  delete from public.nearby_messages where created_at < now() - interval '1 day';
  delete from public.nearby_presence where until < now();
$$);

-- ── хранилище файлов ───────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tour-photos', 'tour-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('agency-docs', 'agency-docs', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;


drop policy if exists tour_photos_write on storage.objects;
create policy tour_photos_write on storage.objects for insert to authenticated
  with check (bucket_id = 'tour-photos' and (public.my_agency_folder(name) or public.is_admin()));
-- без права «видеть» строку supabase-js не может удалить файл (remove сначала ищет его).
-- Туристам это не нужно: фото открываются по публичной ссылке, мимо этих правил.
drop policy if exists tour_photos_read_own on storage.objects;
create policy tour_photos_read_own on storage.objects for select to authenticated
  using (bucket_id = 'tour-photos' and (public.my_agency_folder(name) or public.is_admin()));
drop policy if exists tour_photos_delete on storage.objects;
create policy tour_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'tour-photos' and (public.my_agency_folder(name) or public.is_admin()));

drop policy if exists agency_docs_write on storage.objects;
create policy agency_docs_write on storage.objects for insert to authenticated
  with check (bucket_id = 'agency-docs' and public.my_agency_folder(name));
drop policy if exists agency_docs_read on storage.objects;
create policy agency_docs_read on storage.objects for select to authenticated
  using (bucket_id = 'agency-docs' and (public.my_agency_folder(name) or public.is_admin()));
drop policy if exists agency_docs_delete on storage.objects;
create policy agency_docs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'agency-docs' and public.my_agency_folder(name));

-- фото профиля: папка = id пользователя
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatars_write on storage.objects;
create policy avatars_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- для delete нужен и select своих файлов (так работает storage api)
drop policy if exists avatars_read_own on storage.objects;
create policy avatars_read_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
