// Условия для турагентств (оферта): агентство принимает их, отправляя анкету. Адрес: /agency-terms
// Решения 26.12.2026: размещение бесплатно; срыв без причины — предупреждение, три за 90 дней — туры скрыты.
import { SELLER } from "./seller.js";

export const AGENCY_TERMS_UPDATED = "2026-12-26";

export const AGENCY_TERMS = {
  ru: {
    title: "Условия для турагентств",
    intro:
      "Это договор между ViaMia и агентством, которое размещает туры в приложении. Отправляя анкету на проверку, агентство принимает эти условия. Анкету отправляет владелец или человек, у которого есть право действовать от имени агентства.",
    sections: [
      {
        h: "Что делает ViaMia",
        p: [
          "Показывает туры агентства туристам, передаёт заявки, даёт кабинет, чат и уведомления. Число заявок мы не обещаем.",
          "ViaMia не туроператор и не проводит туры. Договор на тур агентство заключает с туристом само — в момент, когда подтверждает заявку.",
        ],
      },
      {
        h: "Деньги",
        p: [
          "Размещение для агентства бесплатно: ни комиссии, ни абонентской платы.",
          "Турист платит за тур агентству на месте. Чек выдаёт и налоги платит агентство.",
          "ViaMia может брать с туриста плату за услугу бронирования — 10% от цены тура, но не меньше 150 сом. Это доход ViaMia, она добавляется к цене тура. Агентство не берёт её с туриста и не вычитает из своей цены.",
          "Если решим ввести плату для агентств, предупредим не меньше чем за 30 дней. Не согласны — можно уйти до этой даты без последствий.",
        ],
      },
      {
        h: "Что нужно от агентства",
        p: [
          "Быть зарегистрированным в Кыргызской Республике и иметь все разрешения, которые нужны по закону для ваших туров.",
          "Дать настоящие документы, ИНН, адрес и контакты и обновить их за 7 дней, если что-то изменилось.",
          "Выполнять требования закона «О туризме» о страховании туристов и другие обязательные требования к страхованию. По нашей просьбе — показать полис.",
          "Подбирать гидов и водителей с нужной квалификацией и отвечать за их работу, как за свою.",
        ],
      },
      {
        h: "Туры",
        p: [
          "Описание, программа, фото, длительность и цена должны быть правдой. Цена — полная: всё, что турист обязан заплатить. Что не входит, указывают прямо.",
          "Для туристов ViaMia цена не выше, чем при обращении к вам напрямую.",
          "Предупредите о сложности, опасностях, ограничениях по возрасту и здоровью и о том, что взять с собой.",
          "Размещайте только фото, на которые у вас есть права. Вы разрешаете нам бесплатно показывать их вместе с названием и логотипом в приложении, на сайте и в рекламе ViaMia, пока тур размещён.",
          "Каждый тур проверяет модератор. Мы можем вернуть его на исправление и объясним почему.",
        ],
      },
      {
        h: "Заявки",
        p: [
          "Ответьте на заявку в течение 24 часов: подтвердите (время встречи, гид) или отклоните с причиной. Без ответа она закроется сама.",
          "Подтверждённая заявка обязывает: цену, дату и программу можно менять только с согласия туриста.",
          "Платные дополнения — только с согласия туриста, заранее и с ценой.",
          "О своих правилах отмены и предоплаты сообщите до подтверждения. Они не могут ухудшать права туриста по закону.",
        ],
      },
      {
        h: "Отмена",
        p: [
          "Турист написал об отмене в чат — отметьте отмену в кабинете в тот же день. За 24 часа до начала и раньше мы возвращаем ему всю плату за бронь.",
          "Не можете провести тур — сразу отмените бронь, укажите причину и напишите туристу. Плату за бронь ViaMia вернёт сама, полученное вами возвращаете вы.",
          "Отмена после подтверждения или неявка гида без уважительной причины — предупреждение. Три таких случая за 90 дней — скрываем туры.",
          "Уважительные причины: опасная погода, закрытая дорога, болезнь гида без замены, другие обстоятельства, на которые вы не могли повлиять. Денежных штрафов нет.",
        ],
      },
      {
        h: "Безопасность",
        p: [
          "Агентство отвечает за жизнь, здоровье и имущество туристов во время тура так, как требует закон. Транспорт и снаряжение должны быть исправны.",
          "О несчастном случае, пропаже туриста или другом чрезвычайном происшествии сразу сообщите 112 и органам, которым обязаны по закону, а потом — в поддержку ViaMia, в тот же день.",
        ],
      },
      {
        h: "Данные туристов",
        p: [
          "Вы получаете имя, контакт, дату, число гостей и переписку, чтобы провести тур. Использовать их для рекламы, продавать или передавать другим нельзя. Гиду и водителю — только то, что нужно для поездки.",
          "За эти данные у себя вы отвечаете сами по Цифровому кодексу Кыргызской Республики. Храните их в безопасности и удаляйте, когда они не нужны и закон не требует их хранить.",
          "Если данные утекли, сообщите нам в течение 24 часов.",
          "Прежде чем добавить гида, получите его согласие: турист увидит его имя, телефон и фото.",
        ],
      },
      {
        h: "Что нельзя",
        p: [
          "Просить туриста, который пришёл через ViaMia, отменить бронь и оформить этот же тур мимо приложения.",
          "Писать себе отзывы, покупать их, давить на туриста из-за плохого отзыва или мешать ему вернуть деньги.",
          "Обманывать, оскорблять, дискриминировать, рассылать рекламу в чате, передавать кабинет посторонним.",
        ],
      },
      {
        h: "Нарушения и блокировка",
        p: [
          "За нарушение мы можем попросить исправить, скрыть тур, приостановить или заблокировать кабинет. Причину сообщаем.",
          "Сразу, без предупреждения, — если есть угроза людям, поддельные документы, обман или требование госоргана.",
          "Не согласны — напишите в поддержку. Рассмотрим не позднее 10 календарных дней.",
        ],
      },
      {
        h: "Жалобы туристов",
        p: [
          "Жалобу, которую мы передали, рассмотрите и ответьте за 5 календарных дней: по закону турист должен получить ответ не позднее 10.",
          "По закону мы можем сообщить туристу или госоргану сведения об агентстве как о продавце: название, регистрацию, ИНН, адрес и контакты.",
        ],
      },
      {
        h: "Ответственность",
        p: [
          "За тур перед туристом отвечает агентство. Если из-за его нарушения ViaMia пришлось заплатить туристу, госоргану или другому лицу, агентство возмещает эти подтверждённые расходы. О таком требовании мы сразу сообщим.",
          "Плату за бронь, которую ViaMia вернула туристу из-за отмены агентством, агентство не возмещает.",
          "ViaMia отвечает за свою услугу по закону. За упущенную выгоду агентства из-за перерывов в работе приложения мы не отвечаем, кроме случаев нашего умысла.",
        ],
      },
      {
        h: "Срок, уход и изменения",
        p: [
          "Договор бессрочный. Агентство может уйти в любой день: Профиль → «Удалить аккаунт агентства». Подтверждённые туры нужно провести или отменить по правилам выше.",
          "ViaMia может прекратить договор без нарушения со стороны агентства, предупредив за 30 дней.",
          "Об изменении условий сообщим на почту или в кабинет не меньше чем за 30 дней. Продолжаете размещать туры после этой даты — значит, согласны.",
          "Правила о данных туристов и о возмещении расходов действуют и после ухода.",
        ],
      },
      {
        h: "Споры",
        p: [
          "Сначала пишем друг другу и отвечаем за 10 календарных дней. Не договорились — суд по месту нахождения ViaMia (г. Ош). Применяется право Кыргызской Республики.",
          "Как мы обращаемся с данными самого агентства — в «Политике конфиденциальности» (/privacy). Агентство соблюдает и общие «Условия использования» (/terms); если они расходятся с этим документом, для агентства действует этот документ.",
        ],
      },
      { h: "ViaMia", p: SELLER.ru },
    ],
  },
  en: {
    title: "Terms for tour agencies",
    intro:
      "This is a contract between ViaMia and an agency that lists tours in the app. By submitting its details for review, the agency accepts these terms. The details must be submitted by the owner or someone authorised to act for the agency. If the versions differ, the Russian text prevails.",
    sections: [
      {
        h: "What ViaMia does",
        p: [
          "Shows the agency's tours to tourists, passes on requests and provides a cabinet, chat and notifications. We don't promise a number of requests.",
          "ViaMia is not a tour operator and doesn't run tours. The agency makes the tour contract with the tourist itself, at the moment it confirms the request.",
        ],
      },
      {
        h: "Money",
        p: [
          "Listing is free for agencies: no commission and no subscription.",
          "The tourist pays the agency for the tour on site. The agency issues the receipt and pays its own taxes.",
          "ViaMia may charge the tourist for the booking service: 10% of the tour price, but at least 150 KGS. This is ViaMia's income and is added to the tour price. The agency doesn't collect it from the tourist or deduct it from its price.",
          "If we decide to charge agencies, we'll give at least 30 days' notice. If you disagree, you can leave before that date without consequences.",
        ],
      },
      {
        h: "What we need from the agency",
        p: [
          "Be registered in the Kyrgyz Republic and hold every permit the law requires for your tours.",
          "Provide genuine documents, tax ID, address and contacts, and update them within 7 days if anything changes.",
          "Meet the tourist insurance requirements of the law “On Tourism” and other mandatory insurance requirements. Show the policy if we ask.",
          "Choose qualified guides and drivers and answer for their work as for your own.",
        ],
      },
      {
        h: "Tours",
        p: [
          "The description, programme, photos, duration and price must be true. The price is full: everything the tourist has to pay. State clearly what is not included.",
          "The price for ViaMia tourists is no higher than when they contact you directly.",
          "Warn about difficulty, dangers, age and health limits, and what to bring.",
          "Post only photos you have rights to. You let us show them free of charge, with your name and logo, in the app, on the website and in ViaMia advertising while the tour is listed.",
          "A moderator checks every tour. We may send it back for changes and will explain why.",
        ],
      },
      {
        h: "Requests",
        p: [
          "Answer a request within 24 hours: confirm it (meeting time, guide) or decline it with a reason. With no answer it closes automatically.",
          "A confirmed request is binding: the price, date and programme can change only with the tourist's consent.",
          "Paid extras only with the tourist's consent, in advance and with a price.",
          "Tell the tourist your cancellation and prepayment rules before confirming. They can't reduce the tourist's legal rights.",
        ],
      },
      {
        h: "Cancellation",
        p: [
          "If a tourist cancels in the chat, mark the cancellation in the cabinet the same day. For cancellations 24 hours or more before the start we refund the whole booking fee.",
          "If you can't run a tour, cancel the booking at once, give the reason and message the tourist. ViaMia refunds the booking fee itself; you refund whatever you received.",
          "Cancelling after confirmation, or a guide not showing up, without a valid reason earns a warning. Three such cases in 90 days and we hide your tours.",
          "Valid reasons: dangerous weather, a closed road, a sick guide with no replacement, or other circumstances you couldn't influence. There are no fines.",
        ],
      },
      {
        h: "Safety",
        p: [
          "The agency is responsible for tourists' life, health and property during the tour as the law requires. Vehicles and equipment must be in working order.",
          "Report an accident, a missing tourist or another emergency at once to 112 and the authorities the law requires, and then to ViaMia support the same day.",
        ],
      },
      {
        h: "Tourists' data",
        p: [
          "You receive the name, contact, date, number of guests and chat in order to run the tour. You may not use them for advertising, sell them or pass them on. Guides and drivers get only what the trip needs.",
          "You are responsible for the data you hold under the Digital Code of the Kyrgyz Republic. Keep it safe and delete it when it is no longer needed and the law doesn't require you to keep it.",
          "If data leaks, tell us within 24 hours.",
          "Get a guide's consent before adding them: tourists will see their name, phone and photo.",
        ],
      },
      {
        h: "What is not allowed",
        p: [
          "Asking a tourist who came through ViaMia to cancel and book the same tour outside the app.",
          "Writing or buying your own reviews, pressuring a tourist over a bad review or obstructing a refund.",
          "Deceiving, insulting, discriminating, sending ads in chat or giving outsiders access to the cabinet.",
        ],
      },
      {
        h: "Violations and blocking",
        p: [
          "For a violation we may ask you to fix it, hide a tour, or suspend or block the cabinet. We tell you the reason.",
          "We act at once, without warning, if people are in danger, documents are forged, there is fraud or an authority demands it.",
          "If you disagree, write to support. We review it within 10 calendar days.",
        ],
      },
      {
        h: "Tourists' complaints",
        p: [
          "Review and answer a complaint we pass on within 5 calendar days: by law the tourist must get an answer within 10.",
          "As the law allows, we may give a tourist or an authority the agency's details as a seller: name, registration, tax ID, address and contacts.",
        ],
      },
      {
        h: "Liability",
        p: [
          "The agency is liable to the tourist for the tour. If its violation forces ViaMia to pay a tourist, an authority or anyone else, the agency reimburses those documented costs. We'll tell you about such a claim right away.",
          "The agency does not reimburse a booking fee ViaMia refunded because the agency cancelled.",
          "ViaMia is liable for its own service under the law. We are not liable for the agency's lost profit caused by app downtime, except where we acted intentionally.",
        ],
      },
      {
        h: "Term, leaving and changes",
        p: [
          "The contract has no end date. The agency can leave any day: Profile → “Delete agency account”. Confirmed tours must be run or cancelled under the rules above.",
          "ViaMia can end the contract without a violation by the agency with 30 days' notice.",
          "We announce changes by email or in the cabinet at least 30 days ahead. If you keep listing tours after that date, you agree.",
          "The rules on tourists' data and reimbursement continue to apply after you leave.",
        ],
      },
      {
        h: "Disputes",
        p: [
          "First we write to each other and reply within 10 calendar days. If that fails, the court at ViaMia's location (Osh) decides. The law of the Kyrgyz Republic applies.",
          "How we handle the agency's own data is in the Privacy policy (/privacy). The agency also follows the general Terms of use (/terms); where they differ from this document, this document applies to the agency.",
        ],
      },
      { h: "ViaMia", p: SELLER.en },
    ],
  },
};
