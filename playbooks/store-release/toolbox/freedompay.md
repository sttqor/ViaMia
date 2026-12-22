# Оплата брони через Freedom Pay — что сделать, когда дадут ключи

Картой платят только бронь: 10% от тура, не меньше 150 сом — это доход ViaMia. Тур — агентству на месте.

Код готов и выложен, но выключен. Как работает:
1. Агентство подтверждает заявку → у туриста в билете кнопка «Оплатить бронь · сумма».
2. Кнопка → функция `pay-init` (supabase) создаёт платёж → турист на странице оплаты Freedom Pay.
3. Freedom Pay сообщает результат в функцию `pay-result` → заявка помечается «Бронь оплачена» (видно агентству
   во вкладке «Заявки» и туристу в билете), обоим приходит событие в колокольчик, туристу открываются контакты агентства.
4. Оплаченную бронь турист сам не отменяет — пишет агентству: отменил сам — бронь не
   возвращается, отменяет агентство — оно пишет нам: сначала возврат из кабинета Freedom Pay, потом отмену ставит админ
   (сама база агентству отменить оплаченную не даёт).

Файлы: `supabase/functions/pay-init`, `supabase/functions/pay-result`, `supabase/functions/_shared/freedompay.js`
(тест подписи: `node supabase/functions/freedompay.test.mjs`), база — `05-payments.sql` (уже применён).

## Включить
1. Supabase → Edge Functions → Secrets:
   - `FREEDOMPAY_MERCHANT_ID`, `FREEDOMPAY_SECRET` — из кабинета Freedom Pay;
   - `FREEDOMPAY_CURRENCY` — `KGS` (по умолчанию) или `USD`, если мерчант принимает доллары;
   - `USD_TO_KGS` — курс (цены туров хранятся в USD), например `87.5`; обязателен. Обновлять
     вместе с курсом: на экране живой курс, списывается по этому;
   - `FREEDOMPAY_TESTING=1` — пока тестируем (тестовые карты из их документации), потом убрать;
   - `FREEDOMPAY_API` — если их адрес не `https://api.freedompay.kg`;
   - `SITE_URL` — куда вернуть туриста после оплаты (по умолчанию сайт на Vercel).
2. Сайт: Vercel → `VITE_PAYMENTS=freedompay` → передеплой. Телефон: `EXPO_PUBLIC_PAYMENTS: freedompay` в `env`
   файлов `.github/workflows/mobile-update.yml` и `mobile-android.yml` → Run workflow. Появится кнопка оплаты.
   База (новым файлом в `supabase/migrations/`): контакты агентства — только после оплаты:
   `create or replace function public.payments_live() returns boolean language sql immutable as 'select true';`
   Функцию `push-send` выложить заново (текст «Бронь оплачена»); `pay-init` и `pay-result` тоже выложить
   (правки 22.12: один счёт на бронь; до них применить миграцию `20261222090000_review_fixes.sql`).
3. В кабинете Freedom Pay указать Result URL: `https://wksvdvqxixyjguvbcqza.supabase.co/functions/v1/pay-result`.

## Сверить с их документацией (написано по общему протоколу PayBox, их сайт из облака не открывался)
- адрес создания платежа: `…/init_payment.php`, ответ — XML с `pg_status`, `pg_redirect_url`;
- подпись `pg_sig` = md5(«имя скрипта;значения полей по алфавиту ключей;секрет»);
- для ответа на Result URL имя скрипта — `pay-result` (последняя часть адреса);
- поля результата: `pg_order_id`, `pg_payment_id`, `pg_amount`, `pg_currency`, `pg_result` (1 = оплачено).
- срок счёта `pg_lifetime` (секунды): за час счёт сгорает, 50 минут повторное нажатие открывает его же.
По выдержкам из docs.freedompay.kg (22.12) адрес, подпись и повторы Result URL (каждые полчаса до 2 часов) совпадают; полный список полей проверить с ключами.
Если что-то отличается — поправить `_shared/freedompay.js` и выложить функции заново.

## Перед включением для всех
- политика (`src/privacy-text.js`): строка «оплату картой принимает Freedom Pay, данные карты мы не видим и не храним»;
- анкеты магазинов (`store-listing.md`): «Financial Info → Purchase history», данные карты не собираем;
- данные продавца в `src/payment-text.js` (места «[ТРЕБУЕТ ПРОВЕРКИ ЮРИСТОМ]»).
