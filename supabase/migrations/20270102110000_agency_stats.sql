-- Кабинет агентства: сколько раз открыли тур и сколько заявок пришло — {id тура: {view, created}}; чужому — пусто.
-- Откат: drop function public.agency_tour_stats(uuid, int);
create function public.agency_tour_stats(p_agency uuid, p_days int) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare since date := (now() at time zone 'Asia/Bishkek')::date - least(greatest(p_days, 1), 365) + 1;
begin
  if not (public.is_admin() or coalesce(p_agency in (select public.my_live_agencies()), false)) then return '{}'; end if;
  return (select coalesce(jsonb_object_agg(t.id, jsonb_build_object(
      'view', (select coalesce(sum(f.n), 0) from public.funnel_daily f where f.tour_id = t.id and f.event = 'tour_view' and f.day >= since),
      'created', (select count(*) from public.booking_requests b where b.tour_id = t.id and (b.created_at at time zone 'Asia/Bishkek')::date >= since))), '{}')
    from public.tours t where t.agency_id = p_agency);
end $$;
revoke all on function public.agency_tour_stats(uuid, int) from public, anon;
grant execute on function public.agency_tour_stats(uuid, int) to authenticated;
