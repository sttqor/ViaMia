-- НЕ миграция: запустить руками в день открытия областей. Пока закрыты, в выборе города у них «Скоро».
-- Шесть областей видны всем. Версия 1.0.7 и старше таблицу cities не читает и остаётся с Ошем.
-- Закрыть обратно: update public.cities set status = 'off' where id in ('chuy', 'issyk-kul', 'naryn', 'jalal-abad', 'batken', 'talas');
update public.cities set status = 'open' where id in ('chuy', 'issyk-kul', 'naryn', 'jalal-abad', 'batken', 'talas');
