-- Места в группе. Раньше две заявки по 6 человек к одному гиду при «до 10 человек» подтверждались обе.
-- Группа = тот же гид, тур и день, время пересекается. У туров без числа в «размере группы» ограничения нет.
-- Откат: booking_guard из 20261231100000_booking_rules.sql.
create or replace function public.booking_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare taken int;
begin
  new.updated_at := now();
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') then return new; end if;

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
    if new.status = 'cancelled' and old.paid_at is not null and not public.is_admin() then
      raise exception 'paid booking: refund first';
    end if;
    -- причину отказа требует экран кабинета; база не требует, чтобы старая версия кабинета не ломалась
  end if;

  -- у туров без кабинета (agency_id null) гидов нет, их ведёт админ
  if new.status = 'confirmed' and old.agency_id is not null then
    -- удалили самого гида (on delete set null) — его строки уже нет, не мешаем
    if new.guide_id is null and (old.status <> 'confirmed'
         or exists (select 1 from public.guides g where g.id = old.guide_id)) then
      raise exception 'guide_required';
    end if;
    if new.guide_id is not null
       and row(new.status, new.guide_id, new.meet_at) is distinct from row(old.status, old.guide_id, old.meet_at) then
      perform 1 from public.guides where id = new.guide_id for no key update; -- два подтверждения разом — по очереди
      if exists (select 1 from public.booking_requests o
                  where o.guide_id = new.guide_id and o.id <> new.id and o.status = 'confirmed'
                    and o.date between new.date - 31 and new.date + 31
                    -- вторая заявка в ту же группу — не пересечение
                    and not (o.tour_id = new.tour_id and o.date = new.date and o.start_time is not distinct from new.start_time)
                    and public.booking_span(o) && public.booking_span(new)) then
        raise exception 'guide_busy';
      end if;
      -- вместе с уже подтверждёнными в этой группе — не больше размера группы (одну заявку проверяет booking_fill)
      select sum(o.guests) into taken from public.booking_requests o
       where o.guide_id = new.guide_id and o.id <> new.id and o.status = 'confirmed'
         and o.tour_id = new.tour_id and o.date = new.date and public.booking_span(o) && public.booking_span(new);
      if taken + new.guests > public.group_limit((select t.group_size from public.tours t where t.id = new.tour_id)) then
        raise exception 'group_full';
      end if;
    end if;
  end if;
  return new;
end $$;
