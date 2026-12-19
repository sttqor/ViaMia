// Оплата картой, возврат и контакты продавца — требования платёжного сервиса для КР (комплаенс Freedom Pay).
// Адрес: https://osh-explorer2.vercel.app/payment
// Места с пометкой [ТРЕБУЕТ ПРОВЕРКИ ЮРИСТОМ] — заглушки: заполнить данными ИП и проверить до подачи в платёжку.
export const PAYMENT_UPDATED = "2026-12-20";

export const PAYMENT = {
  ru: {
    title: "Оплата, возврат и контакты",
    intro:
      "Как оплатить бронь банковской картой, как вернуть деньги и как с нами связаться. Цены указаны в сомах (KGS); рядом для удобства показана выбранная вами валюта по текущему курсу.",
    sections: [
      {
        h: "Оплата банковской картой",
        p: [
          "Картой оплачивается только бронь — 10% от цены тура, но не меньше 150 сом. Сам тур вы оплачиваете агентству на месте. Если у тура нет цены («по запросу»), бронь не оплачивается.",
          "К оплате принимаются карты Visa, Mastercard и Элкарт.",
          "После того как агентство подтвердит заявку, в билете появится кнопка «Оплатить бронь» с точной суммой. Она открывает защищённую страницу платёжного сервиса Freedom Pay.",
          "На странице оплаты введите номер карты, срок действия, имя владельца и код CVV/CVC. Если банк попросит, подтвердите платёж кодом из SMS (3-D Secure).",
          "Списание проходит в сомах (KGS). Если карта в другой валюте, курс пересчёта определяет ваш банк.",
          "Данные карты передаются по защищённому соединению (TLS) напрямую в Freedom Pay. ViaMia не видит и не хранит номер карты и код CVV.",
          "После оплаты в билете появится отметка «Бронь оплачена» и контакты агентства, а чек придёт на вашу почту.",
        ],
      },
      {
        h: "Отмена и возврат денег",
        p: [
          "Если тур отменяете вы или не приходите, плата за бронь не возвращается. [ТРЕБУЕТ ПРОВЕРКИ ЮРИСТОМ]",
          "Если тур отменило агентство или он не состоялся по его вине — плата за бронь возвращается полностью.",
          "Деньги возвращаются на ту же карту, с которой прошла оплата. Срок зачисления — от 3 до 10 банковских дней, в зависимости от банка.",
          "Чтобы запросить возврат, напишите нам на почту, указав код брони.",
        ],
      },
      {
        h: "Продавец и контакты",
        p: [
          "Индивидуальный предприниматель: [ФИО — ТРЕБУЕТ ПРОВЕРКИ ЮРИСТОМ]",
          "ИНН: [ТРЕБУЕТ ПРОВЕРКИ ЮРИСТОМ]",
          "Адрес: [г. Ош, улица, дом — ТРЕБУЕТ ПРОВЕРКИ ЮРИСТОМ]",
          "Телефон: [+996 … — ТРЕБУЕТ ПРОВЕРКИ ЮРИСТОМ]",
          "Почта: viamiasupp@gmail.com",
        ],
      },
    ],
  },
  en: {
    title: "Payment, refunds and contacts",
    intro:
      "How to pay the booking fee by bank card, how to get a refund and how to reach us. Prices are in Kyrgyz som (KGS); your chosen currency is shown next to them at the current rate.",
    sections: [
      {
        h: "Paying by bank card",
        p: [
          "Only the booking fee is paid by card: 10% of the tour price, but at least 150 KGS. You pay the agency for the tour itself on site. Tours priced on request have no booking fee.",
          "We accept Visa, Mastercard and Elcart.",
          "Once the agency confirms your request, a “Pay booking fee” button with the exact amount appears in your ticket. It opens the secure Freedom Pay payment page.",
          "Enter the card number, expiry date, cardholder name and CVV/CVC. If your bank asks, confirm the payment with an SMS code (3-D Secure).",
          "You are charged in Kyrgyz som (KGS). If your card is in another currency, your bank sets the conversion rate.",
          "Card details travel over a secure connection (TLS) straight to Freedom Pay. ViaMia never sees or stores your card number or CVV.",
          "After payment your ticket is marked “Booking fee paid”, the agency's contacts open and a receipt is sent to your email.",
        ],
      },
      {
        h: "Cancellations and refunds",
        p: [
          "If you cancel or don't show up, the booking fee is not refunded. [PENDING LEGAL REVIEW]",
          "If the agency cancels the tour or it does not take place through its fault — the booking fee is refunded in full.",
          "Refunds go back to the card you paid with, within 3 to 10 banking days depending on your bank.",
          "To request a refund, email us with your booking code.",
        ],
      },
      {
        h: "Seller and contacts",
        p: [
          "Sole proprietor: [FULL NAME — PENDING LEGAL REVIEW]",
          "Tax ID (INN): [PENDING LEGAL REVIEW]",
          "Address: [Osh, street, building — PENDING LEGAL REVIEW]",
          "Phone: [+996 … — PENDING LEGAL REVIEW]",
          "Email: viamiasupp@gmail.com",
        ],
      },
    ],
  },
};
