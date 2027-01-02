// Условия использования — для App Store / Google Play и экрана в профиле.
// Адрес для магазинов: https://osh-explorer2.vercel.app/terms
// Для агентств — отдельный документ: src/agency-terms-text.js. Реквизиты — src/seller.js.
import { SELLER } from "./seller.js";

export const TERMS_UPDATED = "2027-01-02";

export const TERMS = {
  ru: {
    title: "Условия использования и публичная оферта",
    intro:
      "ViaMia — путеводитель по Кыргызстану и витрина туров местных агентств. Этот документ — публичная оферта по праву Кыргызской Республики: заводя аккаунт, отправляя заявку или оплачивая бронь, вы принимаете эти условия.",
    sections: [
      {
        h: "Кто мы и что делаем",
        p: [
          "Мы показываем места, советы и туры, помогаем собрать маршрут, отправить заявку агентству и общаться с ним. Мы — оператор торговой платформы: сами туры не проводим.",
          "Смотреть места, туры и карту можно бесплатно и без аккаунта. Платная услуга одна — бронирование (см. «Оплата»).",
        ],
      },
      {
        h: "Кто может пользоваться",
        p: [
          "Аккаунт и бронирование — только с 18 лет. Детей в поездку записывает взрослый и отвечает за них.",
          "Указывайте настоящие имя и контакт: по ним вас найдёт агентство. Не передавайте другим код входа и пароль.",
        ],
      },
      {
        h: "Бронирование",
        p: [
          "Перед отправкой вы видите тур, дату, число гостей и цену и можете их исправить.",
          "Бронь — это заявка агентству. Агентство подтверждает её (с временем встречи и гидом) или отклоняет с причиной. Заявка без ответа 24 часа закрывается сама.",
          "Договор на тур заключается между вами и агентством, когда оно подтвердило заявку. Программу, цену, время и место встречи определяет агентство, и оно отвечает за тур. Название агентства указано на странице тура, сведения о нём дадим по запросу.",
          "После подтверждения агентство не может само изменить цену или программу — только с вашего согласия.",
          "Цена тура в другой валюте пересчитана по курсу и может немного отличаться от суммы на месте.",
          "Сразу несколько туров из маршрута — это отдельные заявки. Каждую подтверждают, оплачивают и отменяют отдельно.",
        ],
      },
      {
        h: "Оплата",
        p: [
          "Тур оплачивается на месте — гиду или агентству.",
          "Если в билете есть кнопка «Оплатить бронь», картой оплачивается услуга бронирования ViaMia: 10% от цены тура, но не меньше 150 сом. Точную сумму вы видите до оплаты. Договор с нами на эту услугу заключён с момента оплаты и действует до конца тура или возврата денег.",
          "Если такой кнопки нет, услуга бронирования для вас бесплатна.",
        ],
      },
      {
        h: "Отмена и возврат",
        p: [
          "Неоплаченную бронь отменяют в билете. Оплаченную — сообщением агентству в чате или нам на почту.",
          "Отменили за 24 часа до начала или раньше — вернём плату за бронь полностью. Позже или не пришли — она не возвращается. Отменило агентство или тур не состоялся не по вашей вине — вернём всё. Подробно — на странице «Оплата, возврат и контакты» (/payment).",
          "Если вы заплатили за тур самому агентству, деньги возвращает оно — по закону и по правилам, о которых сообщило до подтверждения.",
        ],
      },
      {
        h: "Агентства",
        p: [
          "Метка «проверено» значит, что модератор ViaMia проверил документы агентства. Это не гарантия качества конкретного тура.",
          "Агентство отвечает за точность описания и цены, безопасность тура, работу гидов, страхование и нужные разрешения.",
          "Если агентство нарушило договорённость, напишите нам: поможем в споре и можем скрыть его туры или заблокировать его.",
        ],
      },
      {
        h: "Отзывы, чаты и «Туристы рядом»",
        p: [
          "Отзыв можно оставить после своей поездки. Плохие отзывы мы не удаляем за то, что они плохие; убираем оскорбления, рекламу, ложь и чужие личные данные.",
          "Нельзя: оскорблять, угрожать, рассылать рекламу, выдавать себя за другого, публиковать чужие данные, ломать сервис или обходить его защиту. За это мы можем удалить сообщение или заблокировать аккаунт.",
          "«Туристы рядом» показывает вас другим туристам только если вы сами это включили. Мы не проверяем этих людей. Встречайтесь в людных местах; неприятного человека можно заблокировать. «Пожаловаться» есть в чатах и под отзывами: жалобу проверит модератор.",
        ],
      },
      {
        h: "Карта, навигатор, переводчик и советы",
        p: [
          "Это справочная информация из открытых источников. Часы работы, дороги, погода и машинный перевод могут быть неточными.",
          "Смотрите на дорогу и соблюдайте правила движения. В горах следите за погодой и своими силами. Не полагайтесь на переводчик там, где важна точность: у врача, в полиции, в документах.",
          "В экстренной ситуации звоните 112.",
        ],
      },
      {
        h: "Права на материалы",
        p: [
          "Дизайн, тексты и рисунки приложения принадлежат ViaMia, фото туров — агентствам, карты и часть фото — их авторам (OpenStreetMap, Wikimedia Commons и другим).",
          "Ваши отзывы и сообщения остаются вашими. Публикуя отзыв, вы разрешаете нам показывать его в приложении, пока он не удалён.",
        ],
      },
      {
        h: "Ответственность",
        p: [
          "Мы отвечаем за свою услугу — работу приложения и бронирование — по законам Кыргызской Республики. За проведение тура отвечает агентство.",
          "Приложение может временно не работать из-за связи, обновлений или сторонних сервисов (карта, погода, платежи).",
          "Ничто в этих условиях не ограничивает права, которые даёт вам закон, и нашу ответственность за вред жизни, здоровью или имуществу. Неясное место толкуется в пользу потребителя.",
        ],
      },
      {
        h: "Жалобы и споры",
        p: [
          "Напишите на почту поддержки: что случилось, код брони, чего вы хотите. Ответим не позднее 10 календарных дней. Жалобу на агентство тоже шлите нам — передадим ему и поможем договориться.",
          "Не договорились — вы можете обратиться в уполномоченный орган по защите прав потребителей или в суд. Применяется право Кыргызской Республики.",
        ],
      },
      {
        h: "Срок и изменения",
        p: [
          "Условия действуют, пока вы пользуетесь приложением. Перестать можно в любой день: Профиль → «Настройки» → «Удалить аккаунт».",
          "Новую версию публикуем здесь и меняем дату вверху. К уже оплаченной брони применяются условия, которые действовали в день оплаты.",
          "Если решим закрыть сервис, предупредим не меньше чем за 30 дней и рассчитаемся по оплаченным броням.",
          "Как мы обращаемся с данными — в «Политике конфиденциальности» (/privacy).",
        ],
      },
      { h: "Оператор сервиса", p: SELLER.ru },
    ],
  },
  en: {
    title: "Terms of use and public offer",
    intro:
      "ViaMia is a guide to Kyrgyzstan and a showcase of tours by local agencies. This document is a public offer under the law of the Kyrgyz Republic: by creating an account, sending a request or paying a booking fee you accept these terms.",
    sections: [
      {
        h: "Who we are and what we do",
        p: [
          "We show places, tips and tours, and help you plan a route, send a request to an agency and talk to it. We are a marketplace operator: we don't run tours ourselves.",
          "You can browse places, tours and the map for free and without an account. The only paid service is booking (see “Payment”).",
        ],
      },
      {
        h: "Who can use it",
        p: [
          "Accounts and booking are for people aged 18 and over only. Children are added to a trip by an adult, who is responsible for them.",
          "Give your real name and contact: the agency uses them to find you. Don't share your sign-in code or password.",
        ],
      },
      {
        h: "Booking",
        p: [
          "Before sending you see the tour, date, number of guests and price, and can correct them.",
          "A booking is a request to an agency. The agency confirms it (with a meeting time and guide) or declines it with a reason. A request with no answer for 24 hours closes automatically.",
          "The tour contract is between you and the agency and is made when the agency confirms the request. The agency sets the programme, price, meeting time and place, and is responsible for the tour. Its name is on the tour page; we give its details on request.",
          "After confirmation the agency cannot change the price or programme on its own — only with your consent.",
          "A tour price in another currency is converted at the exchange rate and may differ slightly from the amount on site.",
          "Booking several tours from your route at once creates separate requests. Each is confirmed, paid and cancelled separately.",
        ],
      },
      {
        h: "Payment",
        p: [
          "Tours are paid on site — to the guide or the agency.",
          "If your ticket has a “Pay booking fee” button, the card payment is for the ViaMia booking service: 10% of the tour price, but at least 150 KGS. You see the exact amount before paying. Our contract with you for this service starts when you pay and lasts until the tour ends or the money is refunded.",
          "If there is no such button, booking is free for you.",
        ],
      },
      {
        h: "Cancellation and refunds",
        p: [
          "Cancel an unpaid booking in your ticket. Cancel a paid one by messaging the agency in the chat or emailing us.",
          "Cancel 24 hours or more before the start and we refund the booking fee in full. Later, or if you don't show up, it is not refunded. If the agency cancels or the tour doesn't happen through no fault of yours, we refund everything. Details are on the “Payment, refunds and contacts” page (/payment).",
          "If you paid the agency itself for the tour, the agency refunds you — under the law and the rules it told you before confirming.",
        ],
      },
      {
        h: "Agencies",
        p: [
          "The “verified” badge means a ViaMia moderator checked the agency's documents. It is not a guarantee of a particular tour's quality.",
          "The agency is responsible for accurate descriptions and prices, tour safety, its guides, insurance and required permits.",
          "If an agency broke the agreement, write to us: we'll help with the dispute and may hide its tours or block it.",
        ],
      },
      {
        h: "Reviews, chats and “Travellers nearby”",
        p: [
          "You can leave a review after your own trip. We don't remove bad reviews for being bad; we remove abuse, ads, falsehoods and other people's personal data.",
          "You may not insult, threaten, send ads, impersonate others, publish other people's data, or break the service or bypass its protection. We may delete the message or block the account.",
          "“Travellers nearby” shows you to other travellers only if you turn it on. We don't vet these people. Meet in public places; you can block an unpleasant person. “Report” is available in chats and under reviews: a moderator will check it.",
        ],
      },
      {
        h: "Map, navigator, translator and tips",
        p: [
          "This is reference information from open sources. Opening hours, roads, weather and machine translation can be inaccurate.",
          "Watch the road and follow traffic rules. In the mountains mind the weather and your own limits. Don't rely on the translator where accuracy matters: with a doctor, the police or documents.",
          "In an emergency call 112.",
        ],
      },
      {
        h: "Rights to content",
        p: [
          "The app's design, texts and drawings belong to ViaMia, tour photos to the agencies, maps and some photos to their authors (OpenStreetMap, Wikimedia Commons and others).",
          "Your reviews and messages remain yours. By posting a review you allow us to show it in the app until it is deleted.",
        ],
      },
      {
        h: "Liability",
        p: [
          "We are liable for our own service — the app and booking — under the law of the Kyrgyz Republic. The agency is liable for running the tour.",
          "The app may be temporarily unavailable because of connection problems, updates or third-party services (maps, weather, payments).",
          "Nothing in these terms limits the rights the law gives you or our liability for harm to life, health or property. Anything unclear is read in the consumer's favour.",
        ],
      },
      {
        h: "Complaints and disputes",
        p: [
          "Email support: what happened, your booking code and what you want. We reply within 10 calendar days. Send us complaints about an agency too — we'll pass them on and help you reach an agreement.",
          "If that fails, you can contact the consumer protection authority or go to court. The law of the Kyrgyz Republic applies.",
        ],
      },
      {
        h: "Term and changes",
        p: [
          "These terms apply while you use the app. You can stop any day: Profile → “Settings” → “Delete account”.",
          "We publish new versions here and change the date at the top. A booking you have already paid for stays under the terms in force on the day of payment.",
          "If we decide to close the service, we'll give at least 30 days' notice and settle all paid bookings.",
          "How we handle data is described in the Privacy policy (/privacy).",
        ],
      },
      { h: "Service operator", p: SELLER.en },
    ],
  },
};
