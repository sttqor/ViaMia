// Оплата картой, возврат и контакты продавца — требования платёжного сервиса для КР (комплаенс Freedom Pay).
// Адрес: https://osh-explorer2.vercel.app/payment
// Места с пометкой [ТРЕБУЕТ ПРОВЕРКИ ЮРИСТОМ] — заглушки: заполнить данными ИП и проверить до подачи в платёжку.
export const PAYMENT_UPDATED = "2026-12-01";

export const PAYMENT = {
  ru: {
    title: "Оплата, возврат и контакты",
    intro:
      "Как оплатить тур банковской картой, как вернуть деньги и как с нами связаться. Цены указаны в сомах (KGS); рядом для удобства показана выбранная вами валюта по текущему курсу.",
    sections: [
      {
        h: "Оплата банковской картой",
        p: [
          "К оплате принимаются карты Visa, Mastercard и Элкарт. Оплата картой доступна для туров, у которых она включена; для остальных оплата — на месте агентству.",
          "После того как агентство подтвердит заявку, в билете появится кнопка «Оплатить». Она открывает защищённую страницу платёжного сервиса Freedom Pay.",
          "На странице оплаты введите номер карты, срок действия, имя владельца и код CVV/CVC. Если банк попросит, подтвердите платёж кодом из SMS (3-D Secure).",
          "Списание проходит в сомах (KGS). Если карта в другой валюте, курс пересчёта определяет ваш банк.",
          "Данные карты передаются по защищённому соединению (TLS) напрямую в Freedom Pay. ViaMia не видит и не хранит номер карты и код CVV.",
          "После оплаты в билете появится отметка «Оплачено», а чек придёт на вашу почту.",
        ],
      },
      {
        h: "Отмена и возврат денег",
        p: [
          "Отмена за 24 часа и раньше до начала тура — возврат полной суммы. [ТРЕБУЕТ ПРОВЕРКИ ЮРИСТОМ]",
          "Отмена позже чем за 24 часа или неявка — по правилам агентства, указанным в описании тура. [ТРЕБУЕТ ПРОВЕРКИ ЮРИСТОМ]",
          "Если тур отменило агентство или он не состоялся по его вине — возврат полной суммы.",
          "Деньги возвращаются на ту же карту, с которой прошла оплата. Срок зачисления — от 3 до 10 банковских дней, в зависимости от банка.",
          "Чтобы запросить возврат, отмените бронь в билете или напишите нам на почту, указав код брони.",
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
      "How to pay for a tour by bank card, how to get a refund and how to reach us. Prices are in Kyrgyz som (KGS); your chosen currency is shown next to them at the current rate.",
    sections: [
      {
        h: "Paying by bank card",
        p: [
          "We accept Visa, Mastercard and Elcart. Card payment is available for tours where it is enabled; otherwise you pay the agency on site.",
          "Once the agency confirms your request, a “Pay” button appears in your ticket. It opens the secure Freedom Pay payment page.",
          "Enter the card number, expiry date, cardholder name and CVV/CVC. If your bank asks, confirm the payment with an SMS code (3-D Secure).",
          "You are charged in Kyrgyz som (KGS). If your card is in another currency, your bank sets the conversion rate.",
          "Card details travel over a secure connection (TLS) straight to Freedom Pay. ViaMia never sees or stores your card number or CVV.",
          "After payment your ticket is marked “Paid” and a receipt is sent to your email.",
        ],
      },
      {
        h: "Cancellations and refunds",
        p: [
          "Cancel 24 hours or more before the tour starts — full refund. [PENDING LEGAL REVIEW]",
          "Cancelling later than 24 hours before, or not showing up — per the agency's rules in the tour description. [PENDING LEGAL REVIEW]",
          "If the agency cancels the tour or it does not take place through its fault — full refund.",
          "Refunds go back to the card you paid with, within 3 to 10 banking days depending on your bank.",
          "To request a refund, cancel the booking in your ticket or email us with your booking code.",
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
