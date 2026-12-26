// Оплата картой, возврат и контакты продавца — требования платёжного сервиса для КР (комплаенс Freedom Pay).
// Адрес: https://osh-explorer2.vercel.app/payment
// Правило возврата (24 часа, решение 26.12.2026) повторяют ключи ticket.feeRefund и ticket.paidCancel — менять вместе.
import { SELLER } from "./seller.js";

export const PAYMENT_UPDATED = "2026-12-26";

export const PAYMENT = {
  ru: {
    title: "Оплата, возврат и контакты",
    intro:
      "Как оплатить бронь банковской картой, как вернуть деньги и как с нами связаться. Оплата идёт в сомах (KGS); рядом для удобства показана выбранная вами валюта по текущему курсу.",
    sections: [
      {
        h: "За что вы платите",
        p: [
          "Картой оплачивается только услуга бронирования ViaMia — 10% от цены тура, но не меньше 150 сом. Эта сумма добавляется к цене тура.",
          "В услугу входит: передача заявки агентству, подтверждённая бронь на вашу дату, контакты агентства и чат с ним, помощь поддержки, если что-то пошло не так.",
          "Сам тур вы оплачиваете агентству на месте. Эти деньги получает агентство, а не ViaMia.",
        ],
      },
      {
        h: "Оплата банковской картой",
        p: [
          "К оплате принимаются карты Visa, Mastercard и Элкарт.",
          "После того как агентство подтвердит заявку, в билете появится кнопка «Оплатить бронь» с точной суммой. Она открывает защищённую страницу платёжного сервиса Freedom Pay.",
          "На странице оплаты введите номер карты, срок действия, имя владельца и код CVV/CVC. Если банк попросит, подтвердите платёж кодом из SMS (3-D Secure).",
          "Списание проходит в сомах (KGS). Если карта в другой валюте, курс пересчёта определяет ваш банк.",
          "Данные карты передаются по защищённому соединению (TLS) напрямую в Freedom Pay. ViaMia не видит и не хранит номер карты и код CVV.",
          "После оплаты в билете появится отметка «Бронь оплачена» и контакты агентства, а чек придёт на вашу почту.",
        ],
      },
      {
        h: "Возврат платы за бронь",
        p: [
          "Вы отменили за 24 часа до начала тура или раньше — возвращаем всю сумму.",
          "Вы отменили позже чем за 24 часа или не пришли — плата не возвращается: к этому времени услуга бронирования оказана полностью. Это правило действует и для брони, оплаченной меньше чем за 24 часа до начала.",
          "Тур отменило агентство, гид не приехал или тур не состоялся по другой причине, которая от вас не зависит, — возвращаем всю сумму.",
          "Деньги списались дважды или по ошибке — возвращаем лишнее.",
          "Начало тура — время встречи, указанное в билете. Время отмены — когда вы отправили сообщение об отмене агентству в чат или нам на почту.",
        ],
      },
      {
        h: "Как вернуть деньги",
        p: [
          "Напишите об отмене агентству в чате брони или нам на почту и укажите код брони. Причину объяснять не нужно.",
          "Мы отправим возврат не позднее 10 календарных дней. Деньги придут на ту же карту; банк зачисляет их обычно за 3–10 банковских дней.",
          "Комиссию за возврат мы не берём.",
          "Деньги, которые вы заплатили агентству за сам тур, возвращает агентство. Если оно отказывает, напишите нам — поможем разобраться.",
        ],
      },
      {
        h: "Жалобы",
        p: [
          "Напишите на почту или позвоните. Ответим не позднее 10 календарных дней.",
          "Эти правила не ограничивают ваши права по Закону Кыргызской Республики «О защите прав потребителей». Вы можете обратиться в уполномоченный орган по защите прав потребителей или в суд.",
        ],
      },
      { h: "Продавец и контакты", p: SELLER.ru },
    ],
  },
  en: {
    title: "Payment, refunds and contacts",
    intro:
      "How to pay the booking fee by bank card, how to get a refund and how to reach us. Payment is taken in Kyrgyz som (KGS); your chosen currency is shown next to it at the current rate.",
    sections: [
      {
        h: "What you pay for",
        p: [
          "Only the ViaMia booking service is paid by card: 10% of the tour price, but at least 150 KGS. It is added to the tour price.",
          "The service includes: passing your request to the agency, a confirmed booking for your date, the agency's contacts and chat, and help from support if something goes wrong.",
          "You pay the agency for the tour itself on site. That money goes to the agency, not to ViaMia.",
        ],
      },
      {
        h: "Paying by bank card",
        p: [
          "We accept Visa, Mastercard and Elcart.",
          "Once the agency confirms your request, a “Pay booking fee” button with the exact amount appears in your ticket. It opens the secure Freedom Pay payment page.",
          "Enter the card number, expiry date, cardholder name and CVV/CVC. If your bank asks, confirm the payment with an SMS code (3-D Secure).",
          "You are charged in Kyrgyz som (KGS). If your card is in another currency, your bank sets the conversion rate.",
          "Card details travel over a secure connection (TLS) straight to Freedom Pay. ViaMia never sees or stores your card number or CVV.",
          "After payment your ticket is marked “Booking fee paid”, the agency's contacts open and a receipt is sent to your email.",
        ],
      },
      {
        h: "Booking fee refunds",
        p: [
          "You cancel 24 hours or more before the tour starts — we refund the full amount.",
          "You cancel less than 24 hours before the start or don't show up — the fee is not refunded: by then the booking service has been provided in full. This also applies to bookings paid less than 24 hours before the start.",
          "The agency cancels, the guide doesn't come or the tour doesn't take place for another reason beyond your control — we refund the full amount.",
          "You were charged twice or by mistake — we refund the excess.",
          "The tour starts at the meeting time shown in your ticket. The cancellation time is when you sent the cancellation to the agency in the chat or to us by email.",
        ],
      },
      {
        h: "How to get a refund",
        p: [
          "Message the agency in the booking chat or email us with your booking code. You don't have to give a reason.",
          "We send the refund within 10 calendar days. It goes back to the same card; banks usually credit it within 3–10 banking days.",
          "We don't charge for refunds.",
          "Money you paid the agency for the tour itself is refunded by the agency. If it refuses, write to us and we'll help sort it out.",
        ],
      },
      {
        h: "Complaints",
        p: [
          "Email or call us. We reply within 10 calendar days.",
          "These rules do not limit your rights under the Kyrgyz Republic law “On Consumer Protection”. You can contact the consumer protection authority or go to court.",
        ],
      },
      { h: "Seller and contacts", p: SELLER.en },
    ],
  },
};
