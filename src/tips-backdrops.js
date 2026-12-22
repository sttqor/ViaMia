// Фоны «Советов»: человек стоит внутри юрты, мечети и базара, предметы лежат на своих местах.
// Чистые данные без JSX — [тег, класс, атрибуты svg]: рисуют сайт (src/TipsParts.jsx) и телефон (mobile/lib/tips).
// Цвета классов s-* — в src/Tips.css и mobile/lib/tips/art.js, менять в обоих местах.
import { horn } from "./ornaments.js";

const f = (v) => +v.toFixed(1);
const range = (n) => Array.from({ length: n }, (_, i) => i);
const path = (cls, d) => ["path", cls, { d }];
const rect = (cls, x, y, width, height, rx = 0) => ["rect", cls, { x: f(x), y, width, height, rx }];
const oval = (cls, cx, cy, rx, ry = rx) => ["ellipse", cls, { cx: f(cx), cy: f(cy), rx, ry }];
const shadow = (x, y, rx, ry = 4) => oval("s-shadow", x, y, rx, ry);
// заострённая арка: x — левый край, w — ширина
const arch = (x, w, y0, y1) =>
  `M${x} ${y1}V${y0 + 14}C${x} ${y0 + 5} ${f(x + w * 0.36)} ${y0 + 5} ${x + w / 2} ${y0}C${f(x + w * 0.64)} ${y0 + 5} ${x + w} ${y0 + 5} ${x + w} ${y0 + 14}V${y1}`;

// ── юрта: стена вогнутая — к краям (ближе к нам) обод выше, а пол ниже
const curve = (edge, mid) => (t) => (1 - t) ** 2 * edge + 2 * t * (1 - t) * mid + t * t * edge;
const rim = curve(62, 116);
const floor = curve(206, 146);
const rods = range(23).map((i) => {
  const t = (i - 11) / 11;
  const u = (t + 1) / 2;
  return `M${f(160 + t * 40)} ${f(24 + Math.sqrt(1 - t * t * 0.98) * 13)}L${f(u * 320)} ${f(rim(u))}`;
});
const kerege = range(27).map((i) => {
  const a = i / 26;
  const to = (b) => `M${f(a * 320)} ${f(rim(a) + 14)}L${f(b * 320)} ${f(floor(b))}`;
  return to(Math.min(1, a + 0.15)) + to(Math.max(0, a - 0.15));
});
const table = [
  rect("s-wall", 0, 0, 320, 340),
  path("s-roof", "M0 0H320V62Q160 116 0 62Z"),
  path("s-rods", `${rods.join("")}M116 20 0 8M204 20 320 8M118 14 60 0M202 14 260 0`),
  oval("s-sky", 160, 24, 44, 16),
  path("s-tunduk", "M116 24H204M160 8V40M132 12Q142 24 132 36M188 12Q178 24 188 36M122 16Q160 23 198 16M122 32Q160 25 198 32"),
  oval("s-ring", 160, 24, 44, 16),
  path("s-line", kerege.join("")),
  path("s-red", "M0 62Q160 116 320 62V76Q160 130 0 76Z"),
  path("s-orn", range(12).map((i) => horn((i + 0.5) * (320 / 12), rim((i + 0.5) / 12) + 7.5, 0.85)).join("")),
  // туш кийиз — вышитый ковёр на стене
  path("s-dark", "M20 94 72 106V160L20 164Z"),
  path("s-red", "M25 101 67 111V155L25 158Z"),
  path("s-orn", horn(46, 122, 1.7) + horn(46, 143, 1.7)),
  // пол — шырдак
  path("s-felt", "M0 206Q160 146 320 206V340H0Z"),
  path("s-red-line", "M0 212Q160 152 320 212"),
  path("s-felt-orn", range(5).map((i) => horn(24 + i * 68, 316, 2.6)).join("")),
  // жүк: сундук и стопка одеял
  shadow(160, 172, 66, 6),
  rect("s-wood", 106, 150, 108, 22, 3),
  path("s-orn", range(4).map((i) => horn(120 + i * 27, 161, 1)).join("")),
  rect("s-gold", 112, 141, 96, 10, 5),
  rect("s-dark", 108, 131, 104, 10, 5),
  rect("s-red", 112, 121, 96, 10, 5),
  rect("s-gold", 118, 111, 84, 10, 5),
  path("s-beam", "M120 34 60 262Q160 296 260 262L200 34Z"),
  // төшөк — подстилки вокруг стола
  path("s-mat", "M12 232Q4 214 30 206L74 196Q58 222 60 262Q28 270 18 262Z"),
  path("s-mat", "M308 232Q316 214 290 206L246 196Q262 222 260 262Q292 270 302 262Z"),
  shadow(160, 276, 118, 26),
  path("s-wood", "M42 238V252Q42 290 160 290T278 252V238Z"),
  oval("s-cloth", 160, 238, 118, 42),
  oval("s-trim", 160, 238, 109, 36),
  shadow(92, 237, 20),
  shadow(160, 239, 24),
  shadow(230, 237, 25),
  shadow(126, 269, 12, 3),
];

// ── мечеть: михраб, окна, люстра, ковёр рядами и порог, где разуваются
const column = (x) => [rect("s-pale", x, 62, 13, 132), rect("s-cap", x - 3, 54, 19, 9, 2), rect("s-cap", x - 3, 190, 19, 8, 2)];
const grille = range(4)
  .map((i) => `M${2 + i * 12} 136l${46 - i * 12} -${46 - i * 12}M2 ${100 + i * 12}l${36 - i * 12} ${36 - i * 12}M${2 + i * 12} 90l${46 - i * 12} ${46 - i * 12}M2 ${126 - i * 12}l${36 - i * 12} -${36 - i * 12}`)
  .join("");
const windowAt = (x) => [
  path("s-sky", `${arch(x, 50, 66, 138)}Z`),
  ["path", "s-line", { d: grille, transform: `translate(${x} 0)` }],
  path("s-frame", `${arch(x, 50, 66, 138)}Z`),
];
const ribs = range(13).map((i) => {
  const a = (Math.PI * i) / 12;
  return `M${f(160 + 64 * Math.cos(a))} ${f(20 * Math.sin(a) - 6)}L${f(160 + 190 * Math.cos(a))} ${f(61 * Math.sin(a) - 6)}`;
});
const mosque = [
  rect("s-wall", 0, 0, 320, 340),
  ...[190, 150, 108, 64].map((r, i) => oval(i % 2 ? "s-roof" : "s-dome", 160, -6, r, f(r * 0.32))),
  path("s-line", ribs.join("")),
  ...windowAt(24),
  ...windowAt(246),
  path("s-beam", "M26 138 74 138 132 266 62 266Z"),
  path("s-pale", `${arch(106, 108, 52, 200)}Z`),
  path("s-frame", arch(106, 108, 52, 200)),
  path("s-mihrab", `${arch(118, 84, 68, 200)}Z`),
  path("s-niche", `${arch(130, 60, 88, 200)}Z`),
  path("s-gold-line", `${arch(118, 84, 68, 200)}${arch(112, 96, 60, 200)}`),
  // полумесяц; звёзд из наложенных фигур в мечети не рисуем — читаются как чужой символ
  path("s-gold", "M150 100A15 15 0 1 0 170 100A11.5 11.5 0 1 1 150 100Z"),
  ...column(86),
  ...column(221),
  path("s-line", "M160 0V30"),
  oval("s-lamp-ring", 160, 36, 32, 7),
  ...range(5).map((i) => oval("s-bulb", 132 + i * 14, 34 + [1, 5, 7, 5, 1][i], 3, 4.5)),
  path("s-carpet", "M0 194H320V284H0Z"),
  path("s-row", "M0 202H320M0 217H320M0 238H320M0 266H320"),
  path("s-seam", range(13).map((i) => `M${f(160 + ((i - 6) / 6) * 170)} 194L${f(160 + ((i - 6) / 6) * 290)} 284`).join("")),
  // полка с книгами и вешалка
  shadow(50, 197, 34),
  rect("s-wood", 20, 158, 60, 38, 2),
  rect("s-dark", 25, 164, 50, 27, 1),
  ...range(8).map((i) => rect(["s-red", "s-pale", "s-gold"][i % 3], 27 + i * 5.8, 168 + (i % 2) * 3, 5, 23 - (i % 2) * 3, 1)),
  rect("s-wood", 240, 148, 66, 6, 2),
  path("s-dark", "M252 153v7h3v-7ZM272 153v7h3v-7ZM292 153v7h3v-7Z"),
  // порог
  path("s-wood", "M0 282H320V292H0Z"),
  path("s-stone", "M0 292H320V340H0Z"),
  path("s-line", "M60 292 40 340M140 292 134 340M220 292 228 340M290 292 312 340M0 314H320"),
  oval("s-basin", 74, 318, 31, 8),
  oval("s-dome", 74, 316, 24, 5),
  shadow(234, 315, 22),
];

// ── базар: мы у прилавка, напротив продавец, за ним крытый ряд
const bolts = (x, dir) =>
  ["s-red", "s-gold", "s-dark", "s-spice"].map((cls, i) => path(cls, `M${x} ${70 + i * 22}L${x + dir * 40} ${76 + i * 18}V${88 + i * 18}L${x} ${88 + i * 22}Z`));
const lamp = (x, y) => [path("s-line", `M${x} 30V${y}`), path("s-lamp", `M${x - 6} ${y}H${x + 6}L${x + 8} ${y + 9}Q${x} ${y + 17} ${x - 8} ${y + 9}Z`)];
const melon = (x, y) => [oval("s-melon", x, y, 11, 10), path("s-melon-line", `M${x} ${y - 10}Q${x - 6} ${y} ${x} ${y + 10}M${x} ${y - 10}Q${x + 6} ${y} ${x} ${y + 10}`)];
const crate = (x, y, cls) => [
  ...range(6).map((i) => oval(cls, x + 8 + i * 12, y - 1, 6.5)),
  ...range(5).map((i) => oval(cls, x + 14 + i * 12, y - 8, 6.5)),
  rect("s-sack", x, y + 1, 76, 27, 3),
  path("s-line", `M${x} ${y + 10}h76M${x} ${y + 19}h76`),
];
const sack = (x, y, cls) => [
  path("s-sack", `M${x - 17} ${y}Q${x - 21} ${y + 24} ${x - 15} ${y + 32}H${x + 15}Q${x + 21} ${y + 24} ${x + 17} ${y}C${x + 13} ${y + 7} ${x - 13} ${y + 7} ${x - 17} ${y}Z`),
  path(cls, `M${x - 14} ${y + 1}Q${x} ${y - 17} ${x + 14} ${y + 1}Q${x} ${y + 7} ${x - 14} ${y + 1}Z`),
];
// навес: волнистый край, каждая вторая полоса — терракотовая
const FLAP = 33.2;
const flap = (i) => `M${f(-6 + FLAP * i)} 0h${FLAP}v20q${-FLAP / 2} 20 ${-FLAP} 0Z`;
const seller = [
  path("s-coat", "M124 184C124 146 136 136 152 134H172C188 136 200 146 200 184Z"),
  path("s-shirt", "M153 134 162 150 171 134Z"),
  rect("s-skin", 155, 124, 14, 14, 3),
  oval("s-skin", 162, 113, 14, 17),
  path("s-dark", "M149 118Q162 142 175 118Q174 134 162 135Q150 134 149 118Z"),
  // ак калпак
  path("s-shirt", "M146 104C147 82 156 68 162 62C168 68 177 82 178 104Z"),
  path("s-dark", "M143 103Q162 95 181 103L179 109Q162 102 145 109Z"),
  path("s-thread", "M162 64V97M153 80Q156 88 154 97M171 80Q168 88 170 97"),
];
const bazaar = [
  rect("s-stone", 0, 0, 320, 340),
  path("s-aisle", `${arch(42, 236, 8, 200)}Z`),
  path("s-aisle-far", `${arch(82, 156, 26, 200)}Z`),
  path("s-sky", `${arch(112, 96, 44, 200)}Z`),
  path("s-line", arch(42, 236, 8, 200) + arch(82, 156, 26, 200) + arch(112, 96, 44, 200)),
  ...bolts(0, 1),
  ...bolts(320, -1),
  ...lamp(92, 50),
  ...lamp(228, 50),
  ...lamp(62, 64),
  ...lamp(258, 64),
  ...seller,
  ...[[247, 160], [277, 160], [262, 161], [254, 147], [270, 147]].flatMap(([x, y]) => melon(x, y)),
  path("s-cloth", range(5).map((i) => flap(i * 2)).join("")),
  path("s-red", range(5).map((i) => flap(i * 2 + 1)).join("")),
  path("s-counter", "M20 168H300L336 222H-16Z"),
  rect("s-wood", -4, 222, 328, 9),
  rect("s-cloth", -4, 230, 328, 114),
  path("s-trim", "M0 256H320"),
  shadow(66, 204, 26),
  shadow(136, 211, 30),
  shadow(210, 211, 30),
  shadow(276, 208, 12, 3),
  ...crate(10, 298, "s-apple"),
  ...sack(116, 292, "s-red"),
  ...sack(158, 292, "s-gold"),
  ...sack(200, 292, "s-spice"),
  ...crate(232, 298, "s-pear"),
];

export const BACKDROP = { table, mosque, bazaar };
