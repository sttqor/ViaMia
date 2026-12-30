-- Бишкек: агентства уже добавляют туры, туристам город ещё не виден. Открыть всем — 20261230120000_bishkek_open.sql.
update public.cities set status = 'agency' where id = 'bishkek' and status = 'off';
