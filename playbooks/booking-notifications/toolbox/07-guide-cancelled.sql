-- АРХИВ: уже в supabase/schema.sql. Не запускать — старая версия вернёт закрытые дыры. Новые правки — supabase/migrations/.
do $$ begin raise exception 'архив: правки базы — в supabase/migrations'; end $$;

-- Гид узнаёт, что тур отменён или его сняли (раньше событий не было — гид приехал бы зря).
-- Найдено прогоном 30 заявок 19.12.2026. Тип «cancelled» приложение 1.0.1 уже умеет показывать.
create or replace function public.guide_notify() returns trigger
language plpgsql security definer set search_path to 'public' as $$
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
