// Советы туристу: обычаи и этикет в Оше.
//
// КАК ДОБАВИТЬ СОВЕТ: допишите объект в TIPS.
//   topic — id из TIP_TOPICS; kind — "must" (обязательно), "do" (принято), "dont" (не принято).
//   title/text — по-русски, блок en: { title, text } — перевод.
import { Bus, Coffee, Handshake, MoonStar, ShoppingBasket, Sparkles } from "lucide-react";

export const TIP_TOPICS = [
  { id: "all", label: "Все", en: { label: "All" }, Icon: Sparkles },
  { id: "mosque", label: "Мечеть", en: { label: "Mosque" }, Icon: MoonStar },
  { id: "table", label: "За столом", en: { label: "At the table" }, Icon: Coffee },
  { id: "people", label: "Общение", en: { label: "People" }, Icon: Handshake },
  { id: "bazaar", label: "Базар", en: { label: "Bazaar" }, Icon: ShoppingBasket },
  { id: "city", label: "В городе", en: { label: "Getting around" }, Icon: Bus },
];

export const TIPS = [
  // ── мечеть ──
  {
    id: "mosque-ablution",
    topic: "mosque",
    kind: "must",
    title: "Молятся только после омовения",
    text: "Перед намазом мусульмане совершают омовение — даарат: моют руки, лицо, рот, ноги. Для этого у мечети есть комната с кранами. Если вы пришли просто посмотреть, омовение не нужно, но приходите опрятными.",
    en: {
      title: "Prayer only after ablution",
      text: "Before prayer Muslims perform ablution (daarat): washing hands, face, mouth and feet. Mosques have a washroom for this. If you only come to look, ablution isn't required, but come neat and clean.",
    },
  },
  {
    id: "mosque-shoes",
    topic: "mosque",
    kind: "must",
    title: "Обувь снимают у входа",
    text: "На коврах мечети в обуви не ходят. Оставьте её на полке у двери. Носки лучше чистые и без дыр: сидеть придётся на полу.",
    en: {
      title: "Shoes off at the door",
      text: "Nobody walks on mosque carpets in shoes. Leave them on the rack by the door. Wear clean socks — you may sit on the floor.",
    },
  },
  {
    id: "mosque-dress",
    topic: "mosque",
    kind: "must",
    title: "Закрытые плечи и колени",
    text: "Мужчинам — без шорт и маек. Женщинам — длинная юбка или брюки, рукава и платок на голову. В больших мечетях платок часто дают у входа.",
    en: {
      title: "Cover shoulders and knees",
      text: "Men: no shorts or tank tops. Women: long skirt or trousers, sleeves and a headscarf. Larger mosques often lend scarves at the entrance.",
    },
  },
  {
    id: "mosque-friday",
    topic: "mosque",
    kind: "dont",
    title: "Не заходите во время намаза",
    text: "Пять раз в день мечеть занята молитвой, а в пятницу днём — главный намаз, жума: людей очень много. Приходите между молитвами и не проходите перед молящимися.",
    en: {
      title: "Don't enter during prayer",
      text: "The mosque is busy with prayer five times a day, and Friday midday prayer (juma) draws big crowds. Visit between prayers and never walk in front of someone praying.",
    },
  },
  {
    id: "mosque-photo",
    topic: "mosque",
    kind: "do",
    title: "Фото — только с разрешения",
    text: "Снимать архитектуру обычно можно, людей во время молитвы — нет. Если сомневаетесь, спросите у смотрителя: «Сүрөткө тартсам болобу?»",
    en: {
      title: "Photos only with permission",
      text: "Photographing the building is usually fine, people at prayer is not. When in doubt, ask the caretaker first.",
    },
  },

  // ── за столом ──
  {
    id: "table-tea",
    topic: "table",
    kind: "do",
    title: "Чай гостю наливают всегда",
    text: "В любом доме вам сразу нальют чай — отказываться не принято. Пиалу наполняют лишь наполовину: так хозяин может подливать чаще, это знак внимания. Полная пиала намекает, что гостю пора.",
    en: {
      title: "Guests always get tea",
      text: "Every host will pour you tea right away — it's polite to accept. The bowl is filled only halfway so the host can top it up often, a sign of care. A full bowl hints that it's time to leave.",
    },
  },
  {
    id: "table-bread",
    topic: "table",
    kind: "must",
    title: "Хлеб — святое",
    text: "Лепёшку (нан) не кладут лицевой стороной вниз, не бросают и не оставляют на земле. Её ломают руками и делят на всех. Упавший кусок поднимают.",
    en: {
      title: "Bread is sacred",
      text: "Flatbread (nan) is never placed upside down, thrown or left on the ground. It's broken by hand and shared. If a piece falls, pick it up.",
    },
  },
  {
    id: "table-seat",
    topic: "table",
    kind: "do",
    title: "Подождите, пока вас посадят",
    text: "Почётное место — тёр — дальше всего от входа, его отдают старшим или главному гостю. Не садитесь сами: хозяин покажет, где ваше место.",
    en: {
      title: "Wait to be seated",
      text: "The seat of honour (tör) is the one farthest from the door, kept for elders or the main guest. Don't pick a seat yourself — the host will show you.",
    },
  },
  {
    id: "table-try",
    topic: "table",
    kind: "do",
    title: "Попробуйте хоть немного",
    text: "Отказаться от угощения совсем — обидно для хозяев. Если не голодны, возьмите кусочек и похвалите: «Даамдуу!» — «Вкусно!».",
    en: {
      title: "Try at least a little",
      text: "Refusing food entirely can offend your hosts. If you're not hungry, take a small bite and say \"Daamduu!\" — \"Delicious!\".",
    },
  },
  {
    id: "table-enough",
    topic: "table",
    kind: "do",
    title: "Как сказать «мне хватит»",
    text: "Чай будут подливать, пока пиала пустеет. Чтобы остановиться, оставьте немного на дне или прикройте пиалу ладонью и скажите «Рахмат».",
    en: {
      title: "How to say \"I've had enough\"",
      text: "Tea keeps coming while your bowl is empty. To stop, leave a little at the bottom or cover the bowl with your hand and say \"Rakhmat\".",
    },
  },
  {
    id: "table-omin",
    topic: "table",
    kind: "do",
    title: "«Оомийн» в конце трапезы",
    text: "После еды старший читает короткое благословение — бата, а все проводят ладонями по лицу: «Оомийн». Можно повторить вместе со всеми — это оценят.",
    en: {
      title: "\"Oomiyn\" after the meal",
      text: "After eating, an elder says a short blessing (bata) and everyone passes their palms over their face: \"Oomiyn\". Joining in is appreciated.",
    },
  },

  // ── общение ──
  {
    id: "people-greet",
    topic: "people",
    kind: "do",
    title: "Рука к сердцу",
    text: "Мужчины здороваются за руку, часто двумя руками. С женщиной подождите — протянет ли она руку сама. Кивок с правой рукой у сердца — вежливо всегда.",
    en: {
      title: "Hand on heart",
      text: "Men shake hands, often with both hands. With women, wait to see if she offers her hand. A nod with your right hand on your heart is always polite.",
    },
  },
  {
    id: "people-elders",
    topic: "people",
    kind: "must",
    title: "Старшим — уважение",
    text: "Со старшими здороваются первыми, уступают им место в транспорте и не перебивают. К пожилым обращаются «эже» (к женщине) и «байке» (к мужчине).",
    en: {
      title: "Respect your elders",
      text: "Greet elders first, give up your seat and don't interrupt them. Address older women as \"eje\" and older men as \"baike\".",
    },
  },
  {
    id: "people-right",
    topic: "people",
    kind: "do",
    title: "Всё — правой рукой",
    text: "Деньги, еду и подарки передают правой рукой или двумя. Левой — невежливо.",
    en: {
      title: "Use your right hand",
      text: "Pass money, food and gifts with your right hand or both hands. Using the left is impolite.",
    },
  },
  {
    id: "people-photo",
    topic: "people",
    kind: "dont",
    title: "Не снимайте людей без спроса",
    text: "Особенно женщин и пожилых. Покажите на камеру и улыбнитесь — чаще всего разрешат.",
    en: {
      title: "Don't photograph people without asking",
      text: "Especially women and elders. Point at your camera and smile — most people will say yes.",
    },
  },
  {
    id: "people-langs",
    topic: "people",
    kind: "do",
    title: "Ош говорит на трёх языках",
    text: "Здесь слышно кыргызский, узбекский и русский. Русский понимают почти все, а пара слов по-кыргызски сразу растапливает лёд.",
    en: {
      title: "Osh speaks three languages",
      text: "You'll hear Kyrgyz, Uzbek and Russian. Most people understand Russian, and a couple of Kyrgyz words instantly break the ice.",
    },
  },

  // ── базар ──
  {
    id: "bazaar-haggle",
    topic: "bazaar",
    kind: "do",
    title: "Торговаться можно",
    text: "На базаре Жайма торг — часть игры. Называйте свою цену с улыбкой и не спешите. В магазинах и супермаркетах цены фиксированные.",
    en: {
      title: "Haggling is fine",
      text: "At Jayma Bazaar bargaining is part of the fun. Name your price with a smile and take your time. Shops and supermarkets have fixed prices.",
    },
  },
  {
    id: "bazaar-cash",
    topic: "bazaar",
    kind: "must",
    title: "Нужны наличные сомы",
    text: "Почти у каждого прилавка висит QR-код, но платят по нему из приложений местных банков (MBank, O!Bank, Optima и другие) — у туриста их обычно нет. Карты берут редко, так что держите при себе наличные сомы мелкими купюрами: со сдачей с крупных бывает сложно.",
    en: {
      title: "Bring cash in som",
      text: "Almost every stall has a QR code, but you pay it from a local bank app (MBank, O!Bank, Optima and others) — which tourists usually don't have. Cards are rarely accepted, so carry cash in som in small notes: change for big ones can be hard to find.",
    },
  },
  {
    id: "bazaar-taste",
    topic: "bazaar",
    kind: "do",
    title: "Пробуйте перед покупкой",
    text: "Урюк, орехи, курут, мёд — продавцы сами предложат попробовать. Это нормально и ни к чему не обязывает.",
    en: {
      title: "Taste before you buy",
      text: "Dried apricots, nuts, kurut, honey — sellers will offer a taste. It's normal and doesn't oblige you to buy.",
    },
  },
  {
    id: "bazaar-pockets",
    topic: "bazaar",
    kind: "dont",
    title: "Не держите телефон в заднем кармане",
    text: "В толпе рядов легко потерять вещи. Сумку — перед собой, телефон — во внутренний карман.",
    en: {
      title: "Keep your phone out of back pockets",
      text: "It's easy to lose things in the crowded rows. Keep your bag in front and your phone in an inside pocket.",
    },
  },

  // ── в городе ──
  {
    id: "city-taxi",
    topic: "city",
    kind: "do",
    title: "Такси — через приложение",
    text: "Так цена известна заранее. Если ловите машину на улице, договоритесь о цене до посадки.",
    en: {
      title: "Order taxis via an app",
      text: "That way you know the fare upfront. If you hail a car on the street, agree on the price before getting in.",
    },
  },
  {
    id: "city-marshrutka",
    topic: "city",
    kind: "do",
    title: "В маршрутке платят на выходе",
    text: "Номер маршрута — на лобовом стекле. Оплата наличными водителю, когда выходите. Чтобы остановили, скажите водителю «Остановите здесь» — по-русски поймут.",
    en: {
      title: "Pay for minibuses when you get off",
      text: "The route number is on the windscreen. Pay the driver in cash as you get off. To stop, tell the driver — \"Ostanovite zdes\" (Russian for \"stop here\") is understood.",
    },
  },
  {
    id: "city-water",
    topic: "city",
    kind: "dont",
    title: "Не пейте воду из-под крана",
    text: "Берите бутилированную — она продаётся везде. Чай и горячие блюда — безопасно.",
    en: {
      title: "Don't drink tap water",
      text: "Buy bottled water — it's sold everywhere. Tea and hot dishes are safe.",
    },
  },
  {
    id: "city-ramadan",
    topic: "city",
    kind: "do",
    title: "В Рамадан — деликатно",
    text: "Многие постятся от рассвета до заката. Кафе работают, но есть и курить демонстративно на улице днём не стоит.",
    en: {
      title: "Be considerate during Ramadan",
      text: "Many people fast from dawn to sunset. Cafés stay open, but avoid eating or smoking conspicuously on the street during the day.",
    },
  },
  {
    id: "city-bill",
    topic: "city",
    kind: "do",
    title: "Проверьте счёт в кафе",
    text: "Плата за обслуживание часто уже включена в счёт. Если её нет, чаевые оставляют по желанию.",
    en: {
      title: "Check the bill at cafés",
      text: "A service charge is often already included. If not, tipping is up to you.",
    },
  },
];

// ДАСТАРХАН: предметы на столе → совет из TIPS. word — как предмет зовут по-кыргызски (подпись под рисунком).
export const TABLE_ITEMS = [
  { id: "tor", word: "төр", tip: "table-seat" },
  { id: "teapot", word: "чайнек", tip: "table-tea" },
  { id: "bread", word: "нан", tip: "table-bread" },
  { id: "plate", word: "боорсок", tip: "table-try" },
  { id: "piala", word: "пиала", tip: "table-enough" },
  { id: "hands", word: "бата", tip: "table-omin" },
];

// МЕСТА: сцены, которые листают влево — стол, мечеть, базар. title/hint — ключи t(); предметы — как у дастархана.
export const TIP_PLACES = [
  // about — что внизу, пока предмет не выбран: о месте и как себя вести; заголовок — шрифтом «как на часах» (Osh Letters)
  {
    id: "table", title: "tips.table", hint: "tips.tableHint", items: TABLE_ITEMS,
    about: {
      title: "В гостях",
      text: "Дастархан — скатерть с угощением. За ней встречают гостей и подолгу разговаривают за чаем.",
      rules: ["Разуйтесь у двери и подождите, пока хозяин покажет место.", "Не начинайте есть раньше старших.", "Попробуйте всего понемногу и скажите «Рахмат» — «спасибо»."],
      en: {
        title: "As a guest",
        text: "The dastarkhan is a cloth spread with food. Guests are welcomed around it and talk for hours over tea.",
        rules: ["Take your shoes off at the door and wait to be shown your seat.", "Don't start eating before the elders.", "Try a little of everything and say “Rakhmat” — thank you."],
      },
    },
  },
  {
    id: "mosque", title: "tips.mosque", hint: "tips.mosqueHint",
    about: {
      title: "Мечеть",
      text: "Здесь молятся пять раз в день. Посмотреть мечеть лучше между молитвами.",
      rules: ["Оденьтесь закрыто, женщинам нужен платок.", "Говорите тихо, звук телефона выключите.", "Не проходите перед теми, кто молится."],
      en: {
        title: "Mosque",
        text: "People pray here five times a day. The best time to look around is between prayers.",
        rules: ["Dress modestly; women need a headscarf.", "Speak quietly and silence your phone.", "Never walk in front of someone praying."],
      },
    },
    items: [
      { id: "kumgan", word: "кумган", tip: "mosque-ablution" },
      { id: "scarf", word: "жоолук", tip: "mosque-dress" },
      { id: "camera", word: "сүрөт", tip: "mosque-photo" },
      { id: "rug", word: "жайнамаз", tip: "mosque-friday" },
      { id: "shoes", word: "бут кийим", tip: "mosque-shoes" },
    ],
  },
  {
    id: "bazaar", title: "tips.bazaar", hint: "tips.bazaarHint",
    about: {
      title: "Базар",
      text: "Сюда идут за лепёшками, фруктами, специями и одеждой, а заодно узнать новости.",
      rules: ["Сначала поздоровайтесь, потом спрашивайте цену.", "Торговаться можно — спокойно и с улыбкой.", "Возьмите наличные и следите за вещами."],
      en: {
        title: "Bazaar",
        text: "Locals come here for bread, fruit, spices and clothes, and to catch up on the news.",
        rules: ["Say hello first, then ask the price.", "Haggling is fine — calmly and with a smile.", "Bring cash and keep an eye on your things."],
      },
    },
    items: [
      { id: "scales", word: "тараза", tip: "bazaar-haggle" },
      { id: "melon", word: "коон", tip: "bazaar-taste" },
      { id: "money", word: "сом", tip: "bazaar-cash" },
      { id: "phone", word: "телефон", tip: "bazaar-pockets" },
    ],
  },
];

// СИТУАЦИИ: короткая история по шагам. Как добавить — объект с steps: [{ title, text, en: { title, text } }].
export const SCENES = [
  {
    id: "guests",
    Icon: Coffee,
    title: "Вас позвали в гости",
    en: { title: "You're invited to a home" },
    steps: [
      {
        title: "Не с пустыми руками",
        text: "Возьмите что-то к чаю: сладости, фрукты, торт. Дорогой подарок не нужен — важен жест.",
        en: { title: "Don't come empty-handed", text: "Bring something for tea: sweets, fruit or a cake. It needn't be expensive — the gesture matters." },
      },
      {
        title: "Обувь — у порога",
        text: "Разуваются у входа, хозяева дадут тапочки. Носки лучше чистые: сидеть, возможно, придётся на полу.",
        en: { title: "Shoes off at the door", text: "Take your shoes off at the entrance; hosts will offer slippers. Wear clean socks — you may sit on the floor." },
      },
      {
        title: "Төр — для почётных",
        text: "Место напротив входа — төр, самое почётное. Не садитесь сами: подождите, пока хозяин пригласит.",
        en: { title: "Tör is the seat of honour", text: "The place facing the door is the tör, the seat of honour. Wait for the host to seat you rather than picking a place." },
      },
      {
        title: "Сначала чай",
        text: "Стол уже накрыт: лепёшки, сладости, салаты. Это только начало — горячее подадут позже, не наедайтесь сразу.",
        en: { title: "Tea comes first", text: "The table is already laid with bread, sweets and salads. That's only the start — the hot dish comes later, so pace yourself." },
      },
      {
        title: "Уходите после «оомийн»",
        text: "В конце старший читает бата, все проводят ладонями по лицу. После этого можно благодарить хозяйку и прощаться.",
        en: { title: "Leave after \"oomiyn\"", text: "At the end an elder says the bata blessing and everyone passes their palms over their face. Then thank the hostess and say goodbye." },
      },
    ],
  },
  {
    id: "mosque",
    Icon: MoonStar,
    title: "Вы идёте в мечеть",
    en: { title: "You're visiting a mosque" },
    steps: [
      {
        title: "Закрытые плечи и колени",
        text: "Мужчинам — брюки и рукава, женщинам — длинная юбка или брюки и платок на голову. Платок лучше взять с собой.",
        en: { title: "Cover shoulders and knees", text: "Men: trousers and sleeves. Women: a long skirt or trousers and a headscarf — bring one with you." },
      },
      {
        title: "Обувь — на полку",
        text: "На ковры в обуви не заходят. Оставьте её на полке у двери.",
        en: { title: "Shoes on the rack", text: "Nobody walks on the carpets in shoes. Leave them on the rack by the door." },
      },
      {
        title: "Тише во время намаза",
        text: "Если идёт молитва, встаньте у стены и подождите. Не проходите прямо перед молящимися.",
        en: { title: "Quiet during prayer", text: "If prayer is under way, stand by the wall and wait. Don't walk directly in front of people praying." },
      },
      {
        title: "Фото — с разрешения",
        text: "Интерьер обычно можно снимать, людей — только спросив. Молящихся не снимают.",
        en: { title: "Photos with permission", text: "The interior is usually fine to photograph; people only if you ask. Never photograph those praying." },
      },
    ],
  },
  {
    id: "bazaar",
    Icon: ShoppingBasket,
    title: "Вы на базаре",
    en: { title: "You're at the bazaar" },
    steps: [
      {
        title: "Сначала пройдитесь",
        text: "Не покупайте у первого прилавка. Пройдите ряд, посмотрите цены — так поймёте, сколько стоит на самом деле.",
        en: { title: "Walk around first", text: "Don't buy at the first stall. Walk the row and compare prices to learn what things really cost." },
      },
      {
        title: "«Канча турат?»",
        text: "Так спрашивают «сколько стоит?». Продавцу приятно, когда гость говорит пару слов по-кыргызски.",
        en: { title: "\"Kancha turat?\"", text: "That's \"how much is it?\". Sellers enjoy it when a visitor speaks a few words of Kyrgyz." },
      },
      {
        title: "Торгуйтесь с улыбкой",
        text: "Торг — часть покупки, а не спор. Назовите свою цену, уступите немного, и сойдётесь посередине.",
        en: { title: "Bargain with a smile", text: "Haggling is part of buying, not a fight. Name your price, give a little, and you'll meet in the middle." },
      },
      {
        title: "Наличные и мелкие купюры",
        text: "Карты берут не везде, а QR-коды на прилавках — для приложений местных банков, которых у туриста нет. Держите сомы мелкими купюрами — сдачу с крупной может не найтись.",
        en: { title: "Cash in small notes", text: "Not every stall takes cards, and the QR codes on stalls are for local bank apps tourists don't have. Carry som in small notes — change for a big one may be hard to find." },
      },
    ],
  },
  {
    id: "taxi",
    Icon: Bus,
    title: "Вам нужно такси",
    en: { title: "You need a taxi" },
    steps: [
      {
        title: "Лучше через приложение",
        text: "В приложении такси цена известна заранее и маршрут записан. Это проще, чем объяснять адрес.",
        en: { title: "Use a ride app", text: "With a ride app the price is fixed upfront and the route is recorded — easier than explaining an address." },
      },
      {
        title: "На улице — цена до посадки",
        text: "Если ловите машину на улице, договоритесь о цене до того, как сядете.",
        en: { title: "On the street — agree the fare first", text: "If you hail a car on the street, agree on the fare before you get in." },
      },
      {
        title: "Покажите точку на карте",
        text: "Водитель может не знать название по-русски или по-английски. Покажите место на карте в телефоне.",
        en: { title: "Show the spot on a map", text: "The driver may not know the name in Russian or English. Show the place on your phone's map." },
      },
    ],
  },
];
