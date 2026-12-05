-- ТЕСТ (04.12): 18 туров Best of Osh с их сайта привязаны к кабинету «Best of Osh»,
-- чтобы проверить, что заявка приходит в кабинет и работает чат. Применено 04.12.
update public.tours set agency_id = 'f50daeba-4692-4447-bacd-185e36c87b36'
 where agency_id is null and agency_name = 'Best of Osh' and status = 'published';

-- Откатить (туры снова «без кабинета» — заявки по ним пойдут админу, 03-bookings-without-cabinet.sql):
-- update public.tours set agency_id = null
--  where id in ('food-tour','walking','bread','sary-chelek','arslanbob','issyk-kul','lenin-hike','alay-5','alay-7',
--               'alay-9','yukhin-4','yukhin-8','horse-4','horse-5','horse-9','sulaiman','plov','pamir');
