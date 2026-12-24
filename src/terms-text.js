// Условия использования — для App Store / Google Play и экрана в профиле.
// Адрес для магазинов: https://osh-explorer2.vercel.app/terms
// Оператор — ИП. Адрес, ИНН и телефон — только в src/payment-text.js, чтобы не расходились.
export const TERMS_UPDATED = "2026-12-24";

export const TERMS = {
  ru: {
    title: "Условия использования и публичная оферта",
    intro:
      "ViaMia — бесплатный путеводитель по Ошу и витрина туров местных агентств. Этот документ — публичная оферта: пользуясь приложением или оплачивая тур, вы принимаете эти условия (ст. 398 Гражданского кодекса КР).",
    sections: [
      {
        h: "Кто мы и что делаем",
        p: [
          "Мы показываем места, советы и туры, помогаем собрать маршрут и отправить заявку агентству. Сами туры мы не проводим и не являемся стороной договора на тур.",
          "Оператор сервиса: индивидуальный предприниматель Рахматов Амир Русланович, Кыргызская Республика, г. Ош. Адрес, ИНН и телефон — на странице «Оплата, возврат и контакты».",
        ],
      },
      {
        h: "Бронирование",
        p: [
          "Бронь — это заявка агентству. Агентство подтверждает её (с временем встречи и гидом) или отклоняет с причиной. Заявка без ответа 24 часа закрывается сама.",
          "Договор на тур заключается между вами и агентством. Программу, цену, время и место встречи определяет агентство.",
          "Цены в приложении — ориентир от агентства. В другой валюте они пересчитаны по курсу и могут немного отличаться от итоговой суммы.",
          "Для брони нужен аккаунт: так агентство может связаться с вами, а вы — видеть статус и переписку.",
        ],
      },
      {
        h: "Оплата",
        p: [
          "Тур оплачивается на месте — гиду или агентству. Если в билете есть кнопка «Оплатить бронь», картой оплачивается только бронь: 10% от цены тура, но не меньше 150 сом. Подробнее — на странице «Оплата, возврат и контакты».",
        ],
      },
      {
        h: "Отмена",
        p: [
          "Вы можете отменить заявку в билете, пока она ждёт ответа или подтверждена. Если у агентства свои правила отмены (например, для групповых туров), оно сообщает о них до подтверждения.",
          "Агентство может отклонить или отменить бронь — вы увидите причину в билете и получите уведомление.",
          "Плата за бронь картой возвращается по правилам страницы «Оплата, возврат и контакты». Оплаченную бронь отменяют через чат с агентством.",
          "Если вы заплатили агентству заранее, возврат — по правилам агентства, указанным в описании тура или сообщённым до подтверждения.",
        ],
      },
      {
        h: "Агентства",
        p: [
          "Агентства проходят проверку документов модератором ViaMia. Метка «проверено» значит, что документы проверены, а не гарантию качества конкретного тура.",
          "Агентство отвечает за точность описания, цены, безопасность тура, работу гидов и нужные разрешения.",
          "За ложные сведения, спам или грубость в чате мы можем снять туры с показа или заблокировать агентство.",
        ],
      },
      {
        h: "Самостоятельные прогулки и советы",
        p: [
          "Маршруты, советы и навигатор — справочная информация. Часы работы, цены и дорога могут меняться; в горах следите за погодой и своими силами.",
          "Навигатор работает по открытым картам и может ошибаться. Смотрите на дорогу и соблюдайте правила движения.",
          "В экстренной ситуации звоните 112.",
        ],
      },
      {
        h: "Правила для всех",
        p: [
          "Не публикуйте ложные сведения, чужие данные, рекламу и оскорбления. Аккаунт, нарушающий эти правила, мы можем заблокировать.",
          "Тексты, фото и дизайн приложения принадлежат их авторам; фото туров — агентствам.",
        ],
      },
      {
        h: "Ответственность",
        p: [
          "Приложение предоставляется «как есть». Мы стараемся, чтобы всё работало, но не отвечаем за действия агентств и перебои сторонних сервисов (карты, погода, платежи). Если что-то пошло не так с туром — напишите нам, поможем разобраться.",
          "К этим условиям применяется право Кыргызской Республики. Споры сначала решаем перепиской через поддержку, а если не договорились — в суде по месту нахождения оператора (г. Ош), если закон не даёт вам права обратиться в другой суд.",
        ],
      },
      {
        h: "Изменения и связь",
        p: [
          "Если условия изменятся, мы обновим дату вверху. Вопросы — на почту поддержки ниже.",
          "Как мы обращаемся с данными — в «Политике конфиденциальности».",
        ],
      },
    ],
  },
  en: {
    title: "Terms of use and public offer",
    intro:
      "ViaMia is a free guide to Osh and a showcase of tours by local agencies. This document is a public offer: by using the app or paying for a tour you accept these terms (Art. 398 of the Civil Code of the Kyrgyz Republic).",
    sections: [
      {
        h: "Who we are and what we do",
        p: [
          "We show places, tips and tours, help you plan a route and send a request to an agency. We don't run tours ourselves and are not a party to the tour contract.",
          "Service operator: sole proprietor Amir Ruslanovich Rakhmatov, Osh, Kyrgyz Republic. The address, tax ID and phone are on the “Payment, refunds and contacts” page.",
        ],
      },
      {
        h: "Booking",
        p: [
          "A booking is a request to an agency. The agency confirms it (with a meeting time and guide) or declines it with a reason. A request with no answer for 24 hours closes automatically.",
          "The tour contract is between you and the agency. The agency sets the programme, price, meeting time and place.",
          "Prices in the app are the agency's guide price. In other currencies they are converted at the exchange rate and may differ slightly from the final amount.",
          "Booking requires an account so the agency can reach you and you can see the status and chat.",
        ],
      },
      {
        h: "Payment",
        p: [
          "Tours are paid on site — to the guide or the agency. If your ticket has a “Pay booking fee” button, only the booking fee is paid by card: 10% of the tour price, but at least 150 KGS. See “Payment, refunds and contacts”.",
        ],
      },
      {
        h: "Cancellation",
        p: [
          "You can cancel a request in your ticket while it is pending or confirmed. If the agency has its own cancellation rules (for example, for group tours), it tells you before confirming.",
          "The agency may decline or cancel a booking — you'll see the reason in your ticket and get a notification.",
          "The card booking fee is refunded under the rules on the “Payment, refunds and contacts” page. To cancel a paid booking, message the agency in the chat.",
          "If you paid the agency in advance, refunds follow the agency's rules stated in the tour description or before confirmation.",
        ],
      },
      {
        h: "Agencies",
        p: [
          "Agencies' documents are checked by a ViaMia moderator. The “verified” badge means the documents were checked, not a guarantee of a particular tour's quality.",
          "The agency is responsible for accurate descriptions and prices, tour safety, its guides and required permits.",
          "For false information, spam or abuse in chat we may hide tours or block the agency.",
        ],
      },
      {
        h: "Self-guided walks and tips",
        p: [
          "Routes, tips and the navigator are for information. Opening hours, prices and roads change; in the mountains watch the weather and your own limits.",
          "The navigator uses open maps and can be wrong. Watch the road and follow traffic rules.",
          "In an emergency call 112.",
        ],
      },
      {
        h: "Rules for everyone",
        p: [
          "Don't post false information, other people's data, ads or abuse. We may block accounts that break these rules.",
          "Texts, photos and the app's design belong to their authors; tour photos belong to the agencies.",
        ],
      },
      {
        h: "Liability",
        p: [
          "The app is provided “as is”. We do our best to keep it working but aren't responsible for agencies' actions or outages of third-party services (maps, weather, payments). If something goes wrong with a tour, write to us and we'll help sort it out.",
          "These terms are governed by the law of the Kyrgyz Republic. We first try to settle disputes by writing to support; if that fails, in the court at the operator's location (Osh), unless the law lets you go to another court.",
        ],
      },
      {
        h: "Changes and contact",
        p: [
          "If these terms change, we'll update the date at the top. Questions — email support below.",
          "How we handle data is described in the Privacy policy.",
        ],
      },
    ],
  },
};
