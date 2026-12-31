-- «Подобрать гида: Иссык-Куль» — на фото озеро, а не рыжие скалы (тот же снимок, что на первом экране)
update public.tours
   set images = array['https://upload.wikimedia.org/wikipedia/commons/thumb/e/ed/20141010_Kyrgyzstan_1169_Lake_Issyk-Kul_%2815635724474%29.jpg/960px-20141010_Kyrgyzstan_1169_Lake_Issyk-Kul_%2815635724474%29.jpg'],
       highlights = array_replace(highlights, 'Фото: Nikolai Bulykin, CC BY-SA 4.0', 'Фото: Dan Lundberg, CC BY-SA 2.0'),
       i18n = replace(i18n::text, 'Nikolai Bulykin, CC BY-SA 4.0', 'Dan Lundberg, CC BY-SA 2.0')::jsonb
 where id = 'guide-issyk-kul';
