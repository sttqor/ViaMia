-- Бронь 10% картой (Freedom Pay): пока она не оплачена, телефон и Telegram агентства и гида туристу не видны.
-- Включается вместе с оплатой — одной строкой (playbooks/store-release/toolbox/freedompay.md):
--   create or replace function public.payments_live() returns boolean language sql immutable as 'select true';
create or replace function public.payments_live() returns boolean language sql immutable as 'select false';

create or replace function public.my_trip(p_booking uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare b public.booking_requests; g public.guides; a public.agencies; r jsonb; shown boolean;
begin
  select * into b from public.booking_requests where id = p_booking and user_id = auth.uid();
  if not found then return null; end if;
  r := jsonb_build_object('id', b.id, 'status', b.status, 'meet_at', b.meet_at, 'note', b.agency_note,
                          'decline_reason', b.decline_reason, 'updated_at', b.updated_at,
                          'unread', (select count(*) from public.booking_messages m
                                      where m.booking_id = b.id and m.from_agency and m.deleted_at is null
                                        and m.created_at > coalesce(b.tourist_read_at, 'epoch')));
  -- цена по запросу — бронь не оплачивается, контакты открыты сразу
  shown := not public.payments_live() or b.paid_at is not null or coalesce(b.total_usd, 0) <= 0;
  if b.status in ('confirmed','done') then
    select * into a from public.agencies where id = b.agency_id;
    if found then
      r := r || jsonb_build_object('agency', jsonb_build_object('name', a.name, 'phone', case when shown then a.phone end,
                                                         'telegram', case when shown then a.telegram end));
    end if;
    select * into g from public.guides where id = b.guide_id;
    if found then
      r := r || jsonb_build_object('guide', jsonb_build_object('name', g.name, 'photo_url', g.photo_url, 'langs', g.langs,
                                                              'phone', case when g.show_phone and shown then g.phone end));
    end if;
  end if;
  return r;
end $$;
