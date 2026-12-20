-- Туров без цены на проверке и в показе больше нет (решение 20.12.2026): с них не взять бронь 10%.
-- Черновик и скрытый тур без цены хранить можно.
alter table public.tours add constraint tours_price_required
  check (status not in ('review', 'published') or (price is not null and price > 0));
