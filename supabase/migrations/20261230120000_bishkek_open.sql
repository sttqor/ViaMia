-- Бишкек виден всем. Версия 1.0.7 и старше таблицу cities не читает и остаётся с Ошем.
-- Закрыть обратно: update public.cities set status = 'agency' where id = 'bishkek';
update public.cities set status = 'open' where id = 'bishkek';
