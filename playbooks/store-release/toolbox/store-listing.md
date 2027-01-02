# тексты для app store и google play

Новые тексты про всю страну на 12 языках (вставлять вместе с выпуском 1.0.8) — `store-listing-languages.md`. Ниже — то, что в магазине сейчас, и анкеты.

## общее
- **название:** ViaMia — гид по Ошу (app store: до 30 символов → `ViaMia: гид по Ошу`)
- **подзаголовок (ios, 30):** Места, туры и маршрут на день
- **краткое описание (google, 80):** Путеводитель по Ошу: места на карте, маршрут на день и туры от проверенных агентств
- **категория:** Путешествия (Travel)
- **возраст:** аккаунт только с 18 лет (решение 26.12). google: «Target audience» → 18+; apple: ответить на анкету возраста заново (чат и «Туристы рядом» — общение пользователей)
- **поддержка:** viamiasupp@gmail.com
- **политика:** https://osh-explorer2.vercel.app/privacy
- **условия использования (EULA / Terms):** https://osh-explorer2.vercel.app/terms
- **условия для агентств:** https://osh-explorer2.vercel.app/agency-terms
- **id приложения:** `kg.viamia.app` (после первой загрузки поменять нельзя)

## полное описание (ru)
ViaMia — карманный гид по Ошу для тех, кто путешествует без экскурсовода.

• Карта города: кафе, национальная кухня, музеи, мечети, базары, парки, банкоматы, аптеки и больницы. Поиск, расстояние пешком и маршрут в 2ГИС одной кнопкой.
• Маршрут на день: соберите места и туры в один план и откройте его на карте.
• Туры от проверенных агентств Оша: что входит, сколько длится, где встреча и как проходит бронь. Бронь — это заявка: агентство подтверждает, оплата на месте.
• Работает без интернета: скачайте карту Оша в профиле — пригодится в горах и в роуминге.
• Погода, рассвет и закат, полезные фразы на кыргызском с озвучкой, советы по местному этикету и кнопка SOS.
• Светлая и тёмная тема.

Вы турагентство? Подайте заявку прямо в приложении: Профиль → «Вы турагентство?». После проверки документов ваши туры увидят туристы.

## full description (en)
ViaMia is a pocket guide to Osh, Kyrgyzstan, for travellers without a tour guide.

• City map: cafés, local food, museums, mosques, bazaars, parks, ATMs, pharmacies and hospitals. Search, walking distance and one-tap directions in 2GIS.
• Day route: put places and tours into one plan and open it on the map.
• Tours from verified Osh agencies: what's included, duration, meeting point and how booking works. Booking is a request — the agency confirms, you pay on site.
• Works offline: download the Osh map in your profile — handy in the mountains and when roaming.
• Weather, sunrise and sunset, useful Kyrgyz phrases with audio, local etiquette tips and an SOS button.
• Light and dark theme.

## ключевые слова (ios, 100 символов)
ош,кыргызстан,гид,туры,экскурсии,карта,маршрут,путешествие,osh,kyrgyzstan,travel,guide,tours

## скриншоты
- iphone 6.9" (1320×2868) и 6.5" (1284×2778), android телефон (1080×1920+), минимум 3, лучше 5:
  1. главная (погода, факты) 2. карта с карточкой места 3. маршрут дня на карте 4. тур: организатор «проверено» и шаги брони 5. билет «подтверждено»
- снимать на реальном телефоне в светлой теме, язык — русский (и отдельный набор на английском).

## анкеты магазинов (что отвечать)
- **apple «App Privacy»:** собираем «Contact Info → Email / Phone» (для входа, привязано к пользователю, не для трекинга), «Contact Info → Name» (только при входе через apple / google), «User Content → Other» (заявки на бронь), «User Content → Other User Content» (чат с агентством по брони и чат «туристов рядом» — хранится сутки, есть блокировка; привязан к пользователю), «Identifiers → User ID». Трекинга нет. «Location → Precise Location» — для маршрутов и навигатора координаты уходят в сервис маршрутов OpenStreetMap (FOSSGIS), не привязано к пользователю, не для трекинга. «Location → Coarse Location» — «Туристы рядом» (только по включению, ~100 м, видят другие туристы с именем и фото), привязано к пользователю, функция приложения, не для трекинга. ИИ не используем. «Diagnostics → Crash Data» (sentry, если задан `VITE_SENTRY_DSN`): не привязано к пользователю, не для трекинга. «Usage Data → Product Interaction»: счётчик открытий тура и начатых заявок (`funnel_daily`), без id человека и устройства — не привязано, не для трекинга, цель «Analytics».
- **google «Data safety»:** то же + «App info and performance → Crash logs» (sentry, не передаётся третьим лицам для рекламы) + «App activity → App interactions» (счётчик открытий тура и начатых заявок, обезличен, цель «Analytics») + «Messages → Other in-app messages» (чат с агентством) + «Location → Precise location» (передаётся сервису маршрутов для функции, не хранится) + «Location → Approximate location» (туристы рядом: по включению, ~100 м, видно другим пользователям, удаляется через 15 мин или кнопкой «Скрыть меня»); шифрование при передаче — да (https); удаление — да, в приложении и по почте.
- **дополнить анкеты (28.11):** фото профиля — apple «User Content → Photos or Videos» / google «Photos and videos → Photos» (по желанию, привязано к пользователю, видит только владелец); когда включат оплату картой (Freedom Pay) — apple «Financial Info → Purchase History» / google «Financial info → Purchase history» (сумма, время, номер платежа; данные карты не получаем). Push в веб-версии — адрес подписки браузера; в телефоне (с 1.0.x на Expo) — токен FCM / APNs: google «Device or other IDs», apple «Identifiers → Device ID», привязано к пользователю, только для уведомлений, не для трекинга. Имя и фото видят и другие туристы, если включены «Туристы рядом».
- **переводчик и голосовой ввод (21.12, с 1.0.3):** текст фразы уходит в MyMemory (Translated S.r.l.) только когда человек нажал «Перевести» или закончил говорить; речь распознаёт система (Google / Apple), звук мы не получаем. google «Data safety»: добавить «Messages → Other in-app messages» → передаётся третьей стороне для функции приложения; «Audio → Voice or sound recordings» — обрабатывается системой, не хранится нами. apple «App Privacy»: «User Content → Other User Content», не связано с личностью. Разрешения: RECORD_AUDIO / микрофон + распознавание речи.
- **отметки у мест (22.12, с 1.0.4):** «Отметиться» сохраняет в аккаунте только id места, без координат и времени; само местоположение на сервер не уходит. apple: «User Content → Other User Content» (привязано к пользователю, не для трекинга); google: «App activity → Other user-generated content».
- **навигатор в фоне (04.12, Expo):** пока идёт навигация, GPS работает и при свёрнутом приложении (`mobile/lib/map/background.js`). google: в Play Console → App content → «Foreground service permissions» отметить `FOREGROUND_SERVICE_LOCATION`, вид «Navigation», приложить короткое видео (начать навигацию → свернуть → уведомление «ViaMia ведёт по маршруту» → голос подсказывает). Разрешение «всегда» (`ACCESS_BACKGROUND_LOCATION`) не просим. apple: в App Review notes — «Background location and audio are used only during active turn-by-turn navigation started by the user; a blue status bar indicator is shown.» В анкетах Location добавить: используется и в фоне, только во время навигации.
- **пароли (если спросят):** приложение пароль не хранит. supabase держит только bcrypt-хэш (`auth.users.encrypted_password`, проверено 25.11.2026), сам пароль из него не восстановить. на устройстве — только сессия supabase-js и флаг `has_password`. минимум 8 символов.
- **для проверки apple (App Review Information):** демо-вход — тестовый номер +996 555 000 002 и его пароль (кнопка «войти с паролем»; пароль вписывает владелец, в репозиторий не писать); в заметке: «Booking creates a request to a local agency, payment happens offline. No in-app purchases.»
- **оплата:** покупок в приложении нет; туры — услуги в реальном мире, правило apple 3.1.3(e), apple-оплата не нужна.
