// Карточка профиля «я столько прошёл»: цифры и рисунок. Один набор фигур на всех — экран сайта (src/ProfileCard.jsx),
// экран телефона (mobile/lib/profile/ProfileCard.js) и картинка для соцсетей (там же).
// Фигура — [тег, атрибуты svg]; у текста font: "etno" | "num" | "ui"; "photo" — круглое фото.

const PAST = ["confirmed", "done"];
const WAITING = ["pending", "confirmed", undefined]; // без статуса — ещё не дошла до базы

// предстоящие — ждут ответа или подтверждены и дата не прошла; остальное — история, свежие сверху
export function splitTrips(bookings, today) {
  const isUpcoming = (b) => WAITING.includes(b.status) && !(b.date < today);
  return {
    upcoming: bookings.filter(isUpcoming),
    history: bookings.filter((b) => !isUpcoming(b)).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))),
  };
}
// пройденный тур: подтверждён, и день уже прошёл (или агентство само отметило «завершён»)
export const toursDone = (bookings, today) => bookings.filter((b) => b.status === "done" || (PAST.includes(b.status) && b.date < today)).length;

export const CARD_W = 350;
export const CARD_H = 392;
// картинка 1080×1920 (сторис): карточка по центру
export const STORY = { w: 1080, h: 1920 };
const STORY_UNITS = 392.7; // ширина картинки в единицах карточки
const STORY_H = (STORY_UNITS * STORY.h) / STORY.w;
export const STORY_BOX = [(CARD_W - STORY_UNITS) / 2, (CARD_H - STORY_H) / 2, STORY_UNITS, STORY_H];

// карточка тёмная в обеих темах, а картинка уходит из приложения, поэтому цвета заданы прямо (палитра из design/tokens.css)
const INDIGO = "#1e2638";
const GOLD = "#e9b44c";
const TERRACOTTA = "#c0461f";
const CREAM = "#fbf1e2";
const CX = CARD_W / 2;
const MAX_NAME = 24;
const NAME_Y = 288;
export const PHOTO = { cx: CX, cy: 142, r: 82 };

// пояс юрты (терме боо) поперёк карточки, фото на нём как пряжка: сплошной ряд узких ромбов двух расцветок
const STEP = 36; // от ромба до ромба
const BAND = 37; // половина ширины узора, без каймы
const COLS = [-5, -4, -3, 3, 4, 5]; // ромбы ближе к середине закрыты фото
const rhombs = (cols, w, fill) => {
  const d = cols.map((i) => CX + i * STEP).map((x) => `M${x} ${PHOTO.cy - w * 2}L${x + w} ${PHOTO.cy}L${x} ${PHOTO.cy + w * 2}L${x - w} ${PHOTO.cy}Z`);
  return ["path", { d: d.join(""), fill }];
};
const beltBand = (half, fill) => ["rect", { x: 0, y: PHOTO.cy - half, width: CARD_W, height: half * 2, fill }];
const teeth = [-5, -4, -3, 2, 3, 4].map((i) => CX + (i + 0.5) * STEP).flatMap((x) => [-1, 1].map((k) => `M${x - 7} ${PHOTO.cy + k * BAND}L${x} ${PHOTO.cy + k * 23}L${x + 7} ${PHOTO.cy + k * BAND}Z`));
const odd = COLS.filter((i) => i % 2);
const even = COLS.filter((i) => i % 2 === 0);
const BELT = [
  beltBand(45, GOLD),
  beltBand(42.5, INDIGO),
  beltBand(BAND, TERRACOTTA),
  rhombs(COLS, 20.5, INDIGO),
  rhombs(COLS, 18, CREAM),
  rhombs(even, 14, TERRACOTTA),
  rhombs(even, 9, CREAM),
  rhombs(even, 5.5, INDIGO),
  rhombs(odd, 14, INDIGO),
  rhombs(odd, 9, GOLD),
  rhombs(odd, 5.5, TERRACOTTA),
  ["path", { d: teeth.join(""), fill: GOLD }],
];

// имя заглавными, длинное обрезано; w — примерная ширина строки в «Этно»
function titleOf(name) {
  const chars = [...name.trim().toLocaleUpperCase()];
  const value = chars.length > MAX_NAME ? `${chars.slice(0, MAX_NAME - 1).join("")}…` : chars.join("");
  const size = Math.max(18, Math.min(38, Math.floor(420 / Math.max(1, value.length))));
  return { value, size, w: value.length * (size * 0.47 + 1.6) };
}
// что на карточке нажимается: круг фото и строка имени — рамки в долях карточки (left, top, width, height)
const box = (x, y, w, h) => [x / CARD_W, y / CARD_H, w / CARD_W, h / CARD_H];
export function editSpots(name) {
  const w = Math.min(CARD_W - 20, titleOf(name).w + 72); // по 36 с каждой стороны, справа — карандаш
  return { photo: box(PHOTO.cx - PHOTO.r, PHOTO.cy - PHOTO.r, PHOTO.r * 2, PHOTO.r * 2), name: box(CX - w / 2, NAME_Y - 36, w, 48) };
}

const text = (value, x, y, fontSize, font, more) => ["text", { value: String(value), x, y, fontSize, font, fill: "#ffffff", textAnchor: "middle", ...more }];

// name, since — строки; photo — адрес фото или null; stats — [[число, подпись], …]
export function cardShapes({ name, since, photo, stats }) {
  const title = titleOf(name);
  const step = CARD_W / (stats.length * 2);
  return [
    ["rect", { x: 0, y: 0, width: CARD_W, height: CARD_H, rx: 28, fill: INDIGO }],
    ...BELT,
    ["circle", { cx: CX, cy: PHOTO.cy, r: PHOTO.r + 6, fill: INDIGO, stroke: GOLD, strokeWidth: 2 }],
    ["circle", { ...PHOTO, fill: TERRACOTTA }],
    text([...title.value][0] || "", CX, PHOTO.cy + 28, 80, "etno"),
    ...(photo ? [["photo", { href: photo, ...PHOTO }]] : []),
    text("ViaMia", 20, 34, 18, "ui", { textAnchor: "start", fontWeight: 800 }),
    text(since, CARD_W - 20, 34, 13, "ui", { textAnchor: "end", opacity: 0.8 }),
    text(title.value, CX, NAME_Y, title.size, "etno", { letterSpacing: 1.6 }),
    ...stats.flatMap(([n, label], i) => [text(n, step * (i * 2 + 1), 350, 36, "num", { fontWeight: 800 }), text(label, step * (i * 2 + 1), 371, 14, "ui", { opacity: 0.85 })]),
  ];
}
const storyRect = (x, width) => ["rect", { x, y: STORY_BOX[1], width, height: STORY_BOX[3], fill: TERRACOTTA }];
// крайние ромбы выходят за карточку: на экране их срезает svg, на картинке закрывают поля
export const storyShapes = (card) => [storyRect(STORY_BOX[0], STORY_BOX[2]), ...cardShapes(card), storyRect(STORY_BOX[0], -STORY_BOX[0]), storyRect(CARD_W, -STORY_BOX[0])];
