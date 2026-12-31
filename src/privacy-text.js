// Политика конфиденциальности — для App Store / Google Play и экрана в профиле.
// Меняете, что собираем (новый сервис, аналитика, push) — обновите текст, дату и store-listing.md.
// Адрес для магазинов: https://osh-explorer2.vercel.app/privacy
// Основа — Цифровой кодекс КР (№ 178 от 31.07.2025), ст. 73, 79, 81, 83–86, 89.
import { SELLER } from "./seller.js";

export const PRIVACY_UPDATED = "2027-01-01";
export const SUPPORT_EMAIL = "viamiasupp@gmail.com";

export const PRIVACY = {
  ru: {
    title: "Политика конфиденциальности",
    intro:
      "ViaMia — путеводитель по городам Кыргызстана: места, туры и бронирование у местных агентств. Здесь — какие данные мы получаем, зачем, кому они видны, где хранятся и как их удалить. За данные отвечает владелец сервиса, его реквизиты в конце.",
    sections: [
      {
        h: "Коротко",
        p: [
          "Смотреть места, туры и карту можно без аккаунта.",
          "Данные не продаём, рекламы и сторонней рекламной аналитики в приложении нет.",
          "Аккаунт можно удалить самому в приложении.",
          "Основная база данных находится за пределами Кыргызстана — в Индии.",
        ],
      },
      {
        h: "Аккаунт",
        p: [
          "Почта или телефон — чтобы прислать код и пустить вас в аккаунт. При входе через Apple или Google получаем от них имя и почту (Apple может дать скрытый адрес), а Google — ещё и ссылку на фото профиля. Пароль от Apple или Google мы не видим.",
          "Пароль, если вы его задали, хранится только в виде хэша (bcrypt): восстановить из него пароль нельзя.",
          "Имя и фото профиля — если вы их добавили. Имя видит агентство в вашей заявке и все — в вашем отзыве; фото и имя видят туристы рядом, если вы включили «Туристов рядом».",
          "Избранное, маршрут, отметки «был здесь», язык и другие настройки — на устройстве, а после входа и в аккаунте. Для отметки храним только место, без ваших координат и времени.",
        ],
      },
      {
        h: "Бронь",
        p: [
          "Заявка: имя, контакт, дата, время, число гостей, язык. Её видят агентство, которое проводит тур, его гид, если он назначен, и модератор ViaMia, когда разбирает вопрос или ведёт тур без кабинета.",
          "Чат брони: сообщения, ответы и реакции видите вы, агентство и назначенный гид. Модератор ViaMia может открыть чат, чтобы разобрать жалобу. Не пишите туда данные карты и документов.",
          "Отзыв: имя, оценка и текст видны всем.",
          "Оплата картой, если она включена для брони: данные карты вы вводите на странице Freedom Pay, мы их не видим. Freedom Pay получает от нас номер заказа и сумму, а почту и телефон — если они нужны для чека. У брони хранятся сумма, валюта, время и номер платежа.",
        ],
      },
      {
        h: "Место на карте",
        p: [
          "Геолокацию берём, только когда вы ищете себя на карте, отмечаетесь у места, строите маршрут, включаете навигатор или «Туристов рядом» либо сами отправляете свою точку в чат брони. Точка в чате хранится как обычное сообщение.",
          "Пока навигатор ведёт, приложение в телефоне получает место и в свёрнутом виде — вы видите уведомление или синюю плашку. Остановили навигатор — перестаёт. На наш сервер это место не уходит.",
          "«Туристы рядом» работают, только если вы их включили. На сервер уходит место, округлённое до ~100 м; его, ваше имя и фото видят туристы, которые тоже включили эту функцию. Точное место не храним. «Скрыть меня» убирает метку сразу, без обновлений она пропадает через 15 минут. Сообщения там видите только вы двое, они удаляются через сутки; если один из вас пожалуется, копию последних сообщений увидит модератор.",
        ],
      },
      {
        h: "Уведомления и ошибки",
        p: [
          "Если вы разрешили уведомления, храним адрес вашего браузера или телефона для них и язык. В уведомлении — название тура, дата и начало сообщения. Доставляют его Google, Apple или Mozilla. Выключить можно в профиле или в настройках телефона.",
          "Если приложение падает, в Sentry уходит отчёт: модель устройства, версия системы, место сбоя в коде. Имя, почту и телефон мы туда не добавляем.",
          "Считаем, сколько раз за день открыли тур и начали заявку: только число по туру, с пометкой «сайт» или «приложение». Так же, числом по городу, считаем, сколько раз открыли прогулку, добавили её в маршрут, построили путь, нажали «Поделиться» и ничего не нашли поиском. Кто это был и что искали, не записываем.",
        ],
      },
      {
        h: "Агентства и гиды",
        p: [
          "Данные организации и документы видят само агентство и модератор ViaMia. Туристам видны название, логотип, год основания и число туристов, если они указаны, и туры; контакты открываются по брони.",
          "Сведения об агентстве как о продавце (регистрация, ИНН, адрес) можем сообщить туристу или госоргану, когда этого требует закон.",
          "Имя, телефон и фото гида добавляет агентство. Их видит турист подтверждённой брони.",
        ],
      },
      {
        h: "Почему мы вправе это делать",
        p: [
          "Договор с вами: аккаунт, брони, чат, оплата, кабинет агентства. Без этих данных услуга не работает.",
          "Ваше согласие: геолокация, уведомления, «Туристы рядом», микрофон, переводчик, фото профиля. Вы даёте его, когда сами включаете функцию или разрешаете доступ, и забираете, когда выключаете.",
          "Закон: учёт платежей, ответы на жалобы и законные запросы госорганов.",
          "Законный интерес: защита от мошенничества и спама, исправление ошибок, решение споров.",
          "Решений, которые влияют на ваши права, программа сама не принимает. Единственное исключение по сроку: заявка без ответа закрывается через 24 часа.",
        ],
      },
      {
        h: "Кому и в какие страны уходят данные",
        p: [
          "Supabase — база данных, вход, файлы и чаты. Сервер — в Индии (Мумбаи).",
          "Vercel — работа сайта, США и серверы в других странах. Sentry — отчёты об ошибках, Германия.",
          "Google, Apple и Mozilla — вход и уведомления, США и другие страны. Freedom Pay — оплата, Кыргызстан.",
          "Переводчик MyMemory (Translated S.r.l., Италия) получает только текст, который вы отправили на перевод, в том числе сообщение чата, если нажать под ним «Перевести». Телефоны, почту, ссылки и @ники из сообщений чата перед отправкой убираем. Сервис может долго хранить текст, поэтому не пишите личных данных. Недавние переводы лежат только на вашем устройстве, их можно очистить.",
          "Маршруты (FOSSGIS, Германия) получают точки пути, поиск улиц (Photon, komoot, Германия) — текст запроса. Без имени и аккаунта.",
          "Погода, карта, курсы валют, шрифты и фото (Open-Meteo, OpenFreeMap, open.er-api.com, jsDelivr, Google Fonts, Wikimedia, Unsplash, сайты агентств) загружаются прямо на устройство: эти сервисы видят его IP-адрес и технические данные.",
          "В Кыргызстане пока не опубликован список стран с достаточной защитой данных. Поэтому данные для аккаунта и брони передаём за границу, потому что без этого нельзя выполнить договор с вами, а для остальных функций — когда вы сами их включаете.",
          "Речь для голосового ввода распознаёт ваш телефон или браузер (Google или Apple). К нам звук не попадает.",
          "Ссылка «Открыть в 2ГИС» ведёт в 2ГИС, дальше действуют его правила.",
        ],
      },
      {
        h: "Чего мы не делаем",
        p: [
          "Не продаём данные и не отдаём их рекламщикам.",
          "Не обучаем ИИ на ваших данных и не передаём ИИ-сервисам аккаунт, брони и переписку. Фразы в переводчике и сообщения чата, которые вы попросили перевести, переводит машина.",
          "Не собираем данные о здоровье, религии, национальности и биометрию. Не пишите их в чатах и отзывах без нужды.",
        ],
      },
      {
        h: "Сколько храним",
        p: [
          "Аккаунт, избранное, маршрут, фото профиля и отзывы — пока вы их не удалите.",
          "Заявки, переписка по ним и сведения об оплате — пока они нужны для поездки, учёта, возвратов и споров или пока их требует хранить закон.",
          "Сообщения «Туристов рядом» — сутки, метка на карте — до 15 минут без обновлений.",
          "Уведомления в колокольчике — 90 дней.",
          "Жалобы и копия того, на что пожаловались, — 90 дней после разбора.",
          "Журнал, кто и когда сменил статус заявки, тура или агентства, — год.",
          "Документы агентства — пока оно работает с ViaMia.",
        ],
      },
      {
        h: "Как удалить данные",
        p: [
          "Профиль → «Настройки» → «Удалить аккаунт». Сразу удаляются аккаунт, имя и фото профиля, избранное, отметки, маршрут, отзывы и адреса уведомлений.",
          "Неоплаченные заявки на будущие даты отменяются. Прошлые заявки и переписка по ним остаются у агентства и у нас, но без связи с аккаунтом, а имя и контакт в них стираются. В оплаченных заявках имя и контакт сохраняются, пока нужны для учёта, возврата, спора или по закону.",
          "Если впереди оплаченная поездка, удалить аккаунт можно после неё или через поддержку.",
          "Агентство: Профиль → «Удалить аккаунт агентства» — откроется письмо в поддержку. Удалим кабинет, туры, гидов и документы за 7 дней.",
          "Нет доступа к приложению — напишите на почту с адреса, на который заведён аккаунт. Данные только на устройстве исчезнут вместе с приложением или при очистке данных сайта.",
        ],
      },
      {
        h: "Ваши права",
        p: [
          "Вы можете узнать, какие данные у нас есть, получить копию, исправить, удалить, перенести в другой сервис, возразить против обработки и забрать согласие. Напишите на почту — ответим за 7 рабочих дней.",
          "Мы можем попросить подтвердить, что аккаунт ваш.",
          "Не согласны с ответом — обратитесь в Государственное агентство по защите персональных данных Кыргызской Республики (dpa.gov.kg) или в суд.",
        ],
      },
      {
        h: "Как защищаем",
        p: [
          "Данные идут по защищённому соединению (HTTPS). База проверяет права при каждом запросе: свои брони видите вы, агентство — только свои.",
          "Полной защиты не бывает. Если утечка может вам навредить, мы сообщим вам.",
        ],
      },
      {
        h: "Возраст",
        p: [
          "Аккаунт — только с 18 лет. Мы сознательно не собираем данные детей. Если ребёнок завёл аккаунт, напишите нам — удалим.",
          "Не указывайте в заявке и чате лишних данных о детях, которые едут с вами: достаточно числа гостей и возраста, если его просит агентство.",
        ],
      },
      {
        h: "Изменения",
        p: ["Новую версию публикуем здесь и меняем дату вверху. О важных изменениях сообщим в приложении или на почту. Если понадобится новая цель, для которой нужно согласие, спросим отдельно."],
      },
      { h: "Кто отвечает за данные", p: SELLER.ru },
    ],
  },
  en: {
    title: "Privacy policy",
    intro:
      "ViaMia is a guide to cities in Kyrgyzstan: places, tours and booking with local agencies. This explains what data we get, why, who sees it, where it is stored and how to delete it. The service owner is responsible for the data; their details are at the end.",
    sections: [
      {
        h: "In short",
        p: [
          "You can browse places, tours and the map without an account.",
          "We don't sell data, and the app has no ads or third-party advertising analytics.",
          "You can delete your account yourself in the app.",
          "The main database is outside Kyrgyzstan — in India.",
        ],
      },
      {
        h: "Account",
        p: [
          "Email or phone — to send you a code and sign you in. If you use Apple or Google, we get your name and email from them (Apple may give a relay address), and from Google also a link to your profile photo. We never see your Apple or Google password.",
          "If you set a password, only its hash (bcrypt) is stored; the password can't be recovered from it.",
          "Profile name and photo — if you added them. The agency sees your name in your request and everyone sees it in your review; travellers nearby see your photo and name if you turned on “Travellers nearby”.",
          "Saved items, route, “I've been here” check-ins, language and other settings — on your device and, once you sign in, in your account. For a check-in we keep only the place, not your coordinates or the time.",
        ],
      },
      {
        h: "Booking",
        p: [
          "Request: name, contact, date, time, number of guests, language. It is seen by the agency running the tour, its guide if one is assigned, and a ViaMia moderator when handling an issue or a tour without a cabinet.",
          "Booking chat: messages, replies and reactions are seen by you, the agency and the assigned guide. A ViaMia moderator can open the chat to handle a complaint. Don't send card or ID details there.",
          "Review: your name, rating and text are public.",
          "Card payment, if enabled for the booking: you enter card details on the Freedom Pay page and we never see them. Freedom Pay gets the order number and amount from us, and your email and phone if needed for the receipt. The booking keeps the amount, currency, time and payment number.",
        ],
      },
      {
        h: "Location",
        p: [
          "We use your location only when you find yourself on the map, check in at a place, build a route, turn on the navigator or “Travellers nearby”, or send your point in a booking chat yourself. A point in the chat is stored like any other message.",
          "While the navigator is guiding you, the phone app also gets your location in the background — you see a notification or a blue status bar. Stop the navigator and it stops. This location is not sent to our server.",
          "“Travellers nearby” works only if you turn it on. Your location rounded to ~100 m goes to our server; travellers who turned it on too see it with your name and photo. We don't store your exact location. “Hide me” removes the mark at once; without updates it disappears in 15 minutes. Only the two of you see messages there, and they are deleted after a day; if one of you reports the other, a moderator sees a copy of the latest messages.",
        ],
      },
      {
        h: "Notifications and errors",
        p: [
          "If you allow notifications, we store your browser's or phone's address for them and your language. A notification contains the tour name, date and the start of a message. Google, Apple or Mozilla delivers it. Turn it off in your profile or phone settings.",
          "If the app crashes, a report goes to Sentry: device model, OS version and where in the code it failed. We don't add your name, email or phone number.",
          "We count how many times a day a tour was opened and a request was started: just a number per tour, marked “website” or “app”. In the same way, as a number per city, we count how many times a walk was opened or added to a route, directions were built, “Share” was tapped and a search found nothing. We don't record who it was or what was searched for.",
        ],
      },
      {
        h: "Agencies and guides",
        p: [
          "Company details and documents are seen by the agency itself and the ViaMia moderator. Tourists see the name, logo, year founded and number of tourists if given, and the tours; contacts open with a booking.",
          "We may give a tourist or an authority the agency's details as a seller (registration, tax ID, address) when the law requires it.",
          "A guide's name, phone and photo are added by the agency and shown to the tourist of a confirmed booking.",
        ],
      },
      {
        h: "Why we are allowed to do this",
        p: [
          "Our contract with you: account, bookings, chat, payment, agency cabinet. The service doesn't work without this data.",
          "Your consent: location, notifications, “Travellers nearby”, microphone, translator, profile photo. You give it when you turn a feature on or allow access, and withdraw it when you turn it off.",
          "The law: payment records, answers to complaints and lawful requests from authorities.",
          "Legitimate interest: protection from fraud and spam, fixing errors, settling disputes.",
          "Software doesn't make decisions affecting your rights by itself. The one time-based exception: an unanswered request closes after 24 hours.",
        ],
      },
      {
        h: "Who gets data and in which countries",
        p: [
          "Supabase — database, sign-in, files and chats. The server is in India (Mumbai).",
          "Vercel — runs the website, USA and servers in other countries. Sentry — error reports, Germany.",
          "Google, Apple and Mozilla — sign-in and notifications, USA and other countries. Freedom Pay — payments, Kyrgyzstan.",
          "The MyMemory translator (Translated S.r.l., Italy) gets only the text you submit, including a chat message when “Translate” is tapped under it. We remove phone numbers, emails, links and @usernames from chat messages before sending. It may keep the text for a long time, so don't enter personal data. Recent translations stay only on your device and can be cleared.",
          "Routing (FOSSGIS, Germany) gets the route points, and street search (Photon, komoot, Germany) gets the search text. No name or account.",
          "Weather, maps, exchange rates, fonts and photos (Open-Meteo, OpenFreeMap, open.er-api.com, jsDelivr, Google Fonts, Wikimedia, Unsplash, agency websites) load directly to your device: these services see its IP address and technical data.",
          "Kyrgyzstan has not yet published a list of countries with adequate data protection. So we transfer account and booking data abroad because the contract with you can't be performed otherwise, and data for other features when you turn them on yourself.",
          "Your phone or browser (Google or Apple) recognises speech for voice input. We never receive the audio.",
          "“Open in 2GIS” takes you to 2GIS, where its own rules apply.",
        ],
      },
      {
        h: "What we don't do",
        p: [
          "We don't sell data or give it to advertisers.",
          "We don't train AI on your data or send your account, bookings or chats to AI services. Phrases in the translator and chat messages you ask to translate are machine-translated.",
          "We don't collect data about health, religion or ethnicity, or biometrics. Don't put them in chats and reviews unless you need to.",
        ],
      },
      {
        h: "How long we keep it",
        p: [
          "Account, saved items, route, profile photo and reviews — until you delete them.",
          "Requests, their chat and payment records — while needed for the trip, records, refunds and disputes, or while the law requires.",
          "“Travellers nearby” messages — one day; the mark on the map — up to 15 minutes without updates.",
          "Notifications under the bell — 90 days.",
          "Reports and a copy of the reported content — 90 days after they are handled.",
          "The log of who changed the status of a request, tour or agency, and when — one year.",
          "Agency documents — while the agency works with ViaMia.",
        ],
      },
      {
        h: "Deleting your data",
        p: [
          "Profile → “Settings” → “Delete account”. Your account, profile name and photo, saved items, check-ins, route, reviews and notification addresses are deleted at once.",
          "Unpaid requests for future dates are cancelled. Past requests and their chat stay with the agency and with us but are no longer linked to your account, and the name and contact in them are erased. In paid requests the name and contact are kept while they are needed for accounting, a refund, a dispute or by law.",
          "If you have a paid trip coming up, you can delete the account after it or via support.",
          "Agencies: Profile → “Delete agency account” opens an email to support. We delete the cabinet, tours, guides and documents within 7 days.",
          "No access to the app? Email us from the address your account uses. Data stored only on your device goes away with the app or when you clear the site's data.",
        ],
      },
      {
        h: "Your rights",
        p: [
          "You can find out what data we hold, get a copy, correct it, delete it, move it to another service, object to its use and withdraw consent. Email us — we reply within 7 working days.",
          "We may ask you to confirm that the account is yours.",
          "If you disagree with our answer, contact the State Agency for Personal Data Protection of the Kyrgyz Republic (dpa.gov.kg) or go to court.",
        ],
      },
      {
        h: "How we protect it",
        p: [
          "Data travels over an encrypted connection (HTTPS). The database checks access on every request: you see your own bookings, an agency sees only its own.",
          "No protection is perfect. If a leak could harm you, we will tell you.",
        ],
      },
      {
        h: "Age",
        p: [
          "Accounts are for people aged 18 and over only. We don't knowingly collect children's data. If a child has created an account, write to us and we'll delete it.",
          "Don't put unnecessary data about children travelling with you in requests or chats: the number of guests is enough, plus their age if the agency asks.",
        ],
      },
      {
        h: "Changes",
        p: ["We publish new versions here and change the date at the top. We'll announce important changes in the app or by email. If we need a new purpose that requires consent, we'll ask separately."],
      },
      { h: "Who is responsible for the data", p: SELLER.en },
    ],
  },
};
