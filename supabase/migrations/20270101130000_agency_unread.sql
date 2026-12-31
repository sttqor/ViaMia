-- Непрочитанные сообщения туристов по заявкам агентства: {id брони: число}. p_agency null — туры без кабинета, их ведёт админ.
-- Раньше правило чата проверялось на каждое сообщение: 6 секунд при 50 000 сообщений (предел базы — 8). Здесь права — один раз.
-- Откат: drop function public.agency_unread(uuid);
create function public.agency_unread(p_agency uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not (public.is_admin() or coalesce(p_agency in (select public.my_live_agencies()), false)) then return '{}'; end if;
  return (select coalesce(jsonb_object_agg(x.booking_id, x.n), '{}') from (
    select m.booking_id, count(*) n
      from public.booking_requests b join public.booking_messages m on m.booking_id = b.id
     where (b.agency_id = p_agency or (p_agency is null and b.agency_id is null))
       and not m.from_agency and m.deleted_at is null
       and m.created_at > coalesce(b.agency_read_at, '-infinity')
     group by m.booking_id) x);
end $$;
revoke all on function public.agency_unread(uuid) from public, anon;
grant execute on function public.agency_unread(uuid) to authenticated;
