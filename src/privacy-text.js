// Политика конфиденциальности — для App Store / Google Play и экрана в профиле.
// Меняете, что собираем (новый сервис, аналитика, push) — обновите текст и дату.
// Адрес для магазинов: https://osh-explorer2.vercel.app/privacy
export const PRIVACY_UPDATED = "2026-12-24";
export const SUPPORT_EMAIL = "viamiasupp@gmail.com";

export const PRIVACY = {
  ru: {
    title: "Политика конфиденциальности",
    intro:
      "ViaMia — путеводитель по Ошу: места, туры и бронирование у местных агентств. Здесь коротко и честно о том, какие данные мы получаем и зачем.",
    sections: [
      {
        h: "Что мы собираем",
        p: [
          "Почту или телефон — только если вы входите в аккаунт. Нужны, чтобы прислать код входа.",
          "Если входите через Apple или Google — получаем от них только имя и почту (Apple может дать скрытый адрес вместо настоящего). Пароль от Apple или Google мы не видим.",
          "Имя и фото профиля — если вы их добавили (Профиль → нажать на имя). Имя видит агентство в вашей заявке на бронь, фото — только вы (и туристы рядом, если вы включили «Туристов рядом»). При удалении аккаунта фото удаляется.",
          "Избранное, маршрут дня и места, где вы отметились, — хранятся на телефоне, а после входа ещё и в аккаунте, чтобы не потерялись. О месте сохраняется только то, что вы в нём были, без координат и времени.",
          "Заявку на бронь: имя, контакт для связи, дату и число гостей. Её видит агентство, которое проводит тур, — чтобы подтвердить и связаться с вами.",
          "Переписку по брони — сообщения в чате с агентством. Их видите вы и агентство, которое проводит тур.",
          "Для турагентств: данные организации и документы для проверки (их видят только само агентство и модератор ViaMia), год основания и примерное число туристов в год (видны всем, если указаны), фото туров (видны всем) и данные гидов — имя, телефон, фото (их видит турист после подтверждения брони).",
          "Push-уведомления — только если вы разрешили их в браузере. Храним адрес подписки вашего браузера и язык, чтобы сообщать о брони и сообщениях агентства. В уведомлении — название тура, дата и начало сообщения; их доставляет push-сервис браузера (Google, Apple, Mozilla). Выключить — Профиль → «Уведомления о турах» или выйти из аккаунта.",
          "Оплату картой — только если для тура она включена. Данные карты вы вводите на странице Freedom Pay, мы их не видим и не храним; у брони сохраняются только сумма, валюта, время и номер платежа — для сверки и возврата.",
          "Геолокацию — только когда вы нажимаете «Где я», отмечаетесь у места, строите маршрут или включаете навигатор. Пока навигатор ведёт, приложение получает место и в свёрнутом виде (в телефоне видно уведомление или синюю плашку); остановили навигатор — перестаёт. На наш сервер она не отправляется, кроме «Туристов рядом»; чтобы построить путь, координаты точек уходят в сервис маршрутов (см. ниже).",
          "«Туристы рядом» — только если вы сами включили их на карте. Пока включено и приложение открыто, на наш сервер уходит ваше место, округлённое до ~100 м; другие туристы, которые тоже включили, видят его вместе с вашим именем и фото профиля. Точные координаты не хранятся. Закрыли приложение — метка пропадает через 15 минут; «Скрыть меня» удаляет её сразу. Там же можно написать другому туристу: сообщения видите только вы двое, они хранятся сутки и потом удаляются. Любого можно заблокировать — тогда он не напишет вам, и вы не увидите друг друга на карте.",
        ],
      },
      {
        h: "Чего мы не делаем",
        p: ["Не продаём и не передаём данные рекламщикам. В приложении нет рекламы, трекеров и сторонней аналитики.", "Не передаём ИИ-сервисам ваш аккаунт, брони и переписку и не обучаем на них модели. Единственное исключение — фразы, которые вы сами отправили в переводчик: их переводит машина (см. ниже).", "Если приложение падает, отчёт об ошибке (модель телефона, версия системы, место сбоя в коде) уходит в Sentry — чтобы мы нашли и исправили баг. Имени, почты и телефона в отчёте нет."],
      },
      {
        h: "Где хранятся данные",
        p: [
          "Аккаунты, туры и заявки — в Supabase (облачная база данных). Приложение раздаётся через Vercel.",
          "Пароль, если вы его задали, хранится только в виде хэша (bcrypt) — из него нельзя восстановить сам пароль, поэтому его не видим ни мы, ни Supabase. Данные между телефоном и сервером идут по защищённому соединению (HTTPS).",
          "Погода (Open-Meteo), карта (OpenFreeMap), курсы валют (open.er-api.com, запасной — jsDelivr), шрифты (Google Fonts) и фото туров (сайты агентств, Unsplash, Supabase) запрашиваются напрямую с телефона — эти сервисы видят только обычный технический запрос (IP-адрес, тип устройства), без ваших личных данных.",
          "Маршруты и навигатор: координаты точек пути (и ваше место, если вы его включили) отправляются в сервис маршрутов OpenStreetMap (routing.openstreetmap.de, FOSSGIS e.V.) — без имени, почты и аккаунта.",
          "Переводчик: текст, который вы отправили на перевод, уходит в сервис MyMemory (Translated S.r.l., Италия) — без имени, почты и аккаунта. MyMemory может долго хранить такие фразы, поэтому не пишите личные данные. Мы переводы не сохраняем.",
          "Голосовой ввод — только когда вы нажали на микрофон. Речь распознаёт ваш телефон или браузер (сервисы Google или Apple, по их правилам); к нам звук не попадает и не записывается.",
          "Вход через Google или Apple проходит на их страницах — дальше действуют их правила. Отчёты о падениях — в Sentry (см. выше).",
          "Ссылки «Открыть в 2ГИС» открывают приложение или сайт 2ГИС — дальше действуют их правила.",
        ],
      },
      {
        h: "Сколько храним",
        p: [
          "Пока у вас есть аккаунт. Заявки на бронь остаются у агентства для учёта проведённых туров, но после удаления аккаунта больше не связаны с ним.",
        ],
      },
      {
        h: "Как удалить данные",
        p: [
          "Профиль → «Настройки» → «Удалить аккаунт»: аккаунт, избранное, отметки, маршрут и уведомления удаляются сразу и навсегда. Заявки и переписка по ним остаются у агентства, но больше не связаны с вашим аккаунтом. Если впереди оплаченная поездка, удалить аккаунт можно после неё или через поддержку.",
          "Фото, которые агентство убрало из тура или так и не сохранило, удаляются с сервера; при удалении тура — все его фото.",
          "Аккаунт турагентства: кабинет → «Данные» → «Удалить аккаунт агентства» — откроется письмо в поддержку, удалим агентство, туры, гидов и документы в течение 7 дней (заявки туристов остаются у них).",
          "Данные только на телефоне удаляются вместе с приложением.",
        ],
      },
      {
        h: "Дети",
        p: ["Приложение не предназначено для детей младше 13 лет, и мы сознательно не собираем их данные."],
      },
      {
        h: "Связь",
        p: [
          "Оператор данных: индивидуальный предприниматель Рахматов Амир Русланович, Кыргызская Республика, г. Ош, проспект А. Масалиева, д. 118, кв. 129.",
          "Вопросы и запросы на удаление — на почту поддержки ниже. Если политика изменится, мы обновим дату вверху.",
        ],
      },
    ],
  },
  en: {
    title: "Privacy policy",
    intro:
      "ViaMia is a guide to Osh: places, tours and booking with local agencies. Here is a short, honest summary of what data we get and why.",
    sections: [
      {
        h: "What we collect",
        p: [
          "Your email or phone — only if you sign in. We use it to send you a sign-in code.",
          "If you sign in with Apple or Google, we only get your name and email from them (Apple may give us a private relay address instead). We never see your Apple or Google password.",
          "Profile name and photo — if you added them (Profile → tap your name). The agency sees your name in your booking request; only you see the photo (and travellers nearby, if you turned on “Travellers nearby”). The photo is deleted when you delete your account.",
          "Saved places, your day route and the places you checked in at — stored on your phone and, once you sign in, in your account so they don't get lost. For a check-in we keep only the fact that you were there, with no coordinates or time.",
          "Booking requests: name, contact, date and number of guests. The agency running the tour sees them to confirm and contact you.",
          "Booking chat — messages with the agency. Only you and the agency running the tour can see them.",
          "For tour agencies: company details and documents for verification (only the agency and the ViaMia moderator see them), year founded and rough number of tourists a year (public if given), tour photos (public) and guide details — name, phone, photo (shown to the tourist after a booking is confirmed).",
          "Push notifications — only if you allow them in the browser. We store your browser's subscription address and language to tell you about bookings and agency messages. A notification contains the tour name, date and the start of a message; it is delivered by your browser's push service (Google, Apple, Mozilla). Turn off — Profile → “Tour notifications”, or sign out.",
          "Card payment — only if it is enabled for a tour. You enter card details on the Freedom Pay page; we never see or store them. The booking keeps only the amount, currency, time and payment number — for reconciliation and refunds.",
          "Location — only when you tap “My location”, check in at a place, build a route or start the navigator. While the navigator is guiding you, the app also receives your location in the background (your phone shows a notification or a blue status bar); stop the navigator and it stops. It is never sent to our server, except for “Travellers nearby”; to build a route, the route points are sent to a routing service (see below).",
          "“Travellers nearby” — only if you turn it on in the map. While it is on and the app is open, your location rounded to ~100 m is sent to our server; other travellers who turned it on too see it together with your name and profile photo. Exact coordinates are not stored. Close the app and the mark disappears in 15 minutes; “Hide me” removes it at once. You can also message another traveller there: only the two of you see the messages; they are kept for a day and then deleted. You can block anyone — then they can’t message you and you won’t see each other on the map.",
        ],
      },
      {
        h: "What we don't do",
        p: ["We don't sell data or share it with advertisers. There are no ads, trackers or third-party analytics.", "We don't send your account, bookings or chats to AI services or use them to train models. The only exception is phrases you send to the translator yourself: those are machine-translated (see below).", "If the app crashes, an error report (device model, OS version, where in the code it failed) is sent to Sentry so we can fix the bug. It contains no name, email or phone number."],
      },
      {
        h: "Where data is stored",
        p: [
          "Accounts, tours and bookings are stored in Supabase (cloud database). The app is served by Vercel.",
          "If you set a password, only its hash (bcrypt) is stored. The password itself can't be recovered from it, so neither we nor Supabase can see it. Data between your phone and the server travels over an encrypted connection (HTTPS).",
          "Weather (Open-Meteo), maps (OpenFreeMap), exchange rates (open.er-api.com, backup — jsDelivr), fonts (Google Fonts) and tour photos (agency websites, Unsplash, Supabase) are requested directly from your phone — these services only see a regular technical request (IP address, device type), no personal data.",
          "Routes and the navigator: route point coordinates (and your location, if you turned it on) are sent to the OpenStreetMap routing service (routing.openstreetmap.de, FOSSGIS e.V.) — without your name, email or account.",
          "Translator: the text you submit is sent to the MyMemory service (Translated S.r.l., Italy) — without your name, email or account. MyMemory may store such phrases for a long time, so don't enter personal data. We don't keep translations.",
          "Voice input — only when you tap the microphone. Your phone or browser recognises the speech (Google or Apple services, under their rules); we never receive or record the audio.",
          "Signing in with Google or Apple happens on their pages — their own rules apply. Crash reports go to Sentry (see above).",
          "“Open in 2GIS” links open the 2GIS app or website — their own rules apply there.",
        ],
      },
      {
        h: "How long we keep it",
        p: [
          "As long as you have an account. Booking requests stay with the agency for its records but are no longer linked to you after you delete your account.",
        ],
      },
      {
        h: "Deleting your data",
        p: [
          "Profile → “Settings” → “Delete account”: your account, saved places, check-ins, route and notifications are deleted immediately and permanently. Booking requests and their chat stay with the agency but are no longer linked to your account. If you have a paid trip coming up, you can delete the account after it or via support.",
          "Photos an agency removed from a tour or never saved are deleted from the server; deleting a tour deletes all its photos.",
          "Agency accounts: cabinet → “Profile” → “Delete agency account” opens an email to support; we delete the agency, tours, guides and documents within 7 days (tourists keep their bookings).",
          "Data stored only on your phone is removed together with the app.",
        ],
      },
      {
        h: "Children",
        p: ["The app is not intended for children under 13, and we don't knowingly collect their data."],
      },
      {
        h: "Contact",
        p: [
          "Data controller: sole proprietor Amir Ruslanovich Rakhmatov, 118 A. Masaliev Ave., apt. 129, Osh, Kyrgyz Republic.",
          "Questions and deletion requests — email support below. If this policy changes, we'll update the date at the top.",
        ],
      },
    ],
  },
};
