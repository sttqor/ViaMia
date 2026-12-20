// Сцены «Советов» (стол, мечеть, базар) как чистые данные, без JSX: их рисует и телефон (mobile/lib/tips).
// shortcut: пока это копия чисел из TipsParts.jsx — фон (BACKDROP) сайт уже берёт отсюда, числа предметов — пока нет.

export const SCENE_W = 320;
export const SCENE_H = 214;

// где предмет лежит на сцене
export const ITEM_POS = {
  tor: [160, 22], teapot: [70, 98], bread: [160, 100], plate: [250, 100], piala: [112, 158], hands: [208, 160],
  kumgan: [62, 146], scarf: [100, 66], camera: [222, 66], rug: [160, 124], shoes: [256, 164],
  scales: [72, 98], melon: [146, 108], money: [252, 120], phone: [200, 103],
};
// подпись под предметом
export const LABEL_DY = {
  tor: 28, teapot: 30, bread: 34, plate: 42, piala: 26, hands: 30,
  kumgan: 30, scarf: 24, camera: 24, rug: 47, shoes: 28,
  scales: 46, melon: 38, money: 34, phone: 41,
};
// открытый предмет вылетает сюда и растёт во столько раз
export const FOCUS = { x: 160, y: 104 };
export const BIG = {
  tor: 1.8, teapot: 2.5, bread: 2.6, plate: 2.6, piala: 4, hands: 3.6,
  kumgan: 2.6, scarf: 2.6, camera: 3, rug: 2, shoes: 3,
  scales: 2.5, melon: 2.8, money: 2.6, phone: 2.6,
};

export const HIT_R = 34; // радиус нажатия вокруг предмета
export const TURN = 0.012; // радиан на пиксель пальца
export const SPIN_MS = 1600; // один оборот после вылета
export const SWIPE = 0.2; // доля ширины, после которой сцена переключается
export const FLICK = 0.5; // или быстрый мах, px/мс

// навес ларька: волнистый край из 8 фестонов, каждая вторая полоса — терракотовая
const AWNING_W = 292 / 8;
const AWNING = `M14 38V18Q14 10 22 10H298Q306 10 306 18V38${Array.from(
  { length: 8 },
  (_, i) => `Q${(306 - AWNING_W * (i + 0.5)).toFixed(1)} 50 ${(306 - AWNING_W * (i + 1)).toFixed(1)} 38`,
).join("")}Z`;
const AWNING_STRIPES = Array.from({ length: 4 }, (_, k) => {
  const x0 = 14 + AWNING_W * (k * 2 + 1);
  const x1 = x0 + AWNING_W;
  return `M${x0.toFixed(1)} 10H${x1.toFixed(1)}V38Q${((x0 + x1) / 2).toFixed(1)} 50 ${x0.toFixed(1)} 38Z`;
}).join("");

// полумесяц: рожки вправо, r — внешний радиус
const crescent = (x, y, r) => {
  const h = r * 0.87; // рожки на 60° от оси
  return `M${x + r / 2} ${(y - h).toFixed(1)}A${r} ${r} 0 1 0 ${x + r / 2} ${(y + h).toFixed(1)}A${(r * 0.88).toFixed(1)} ${(r * 0.88).toFixed(1)} 0 1 1 ${x + r / 2} ${(y - h).toFixed(1)}Z`;
};
// минарет по центру x: ствол, балкон, фонарь с куполком и шпилем
const minaret = (x) =>
  `M${x - 8} 204V78H${x + 8}V204ZM${x - 12} 78V71H${x + 12}V78ZM${x - 6} 71V54H${x + 6}V71ZM${x - 8} 54C${x - 9} 44 ${x - 2} 42 ${x} 34C${x + 2} 42 ${x + 9} 44 ${x + 8} 54Z`;

// фон сцены: [тег, класс из Tips.css, атрибуты svg]
export const BACKDROP = {
  table: [
    ["rect", "cloth", { x: 14, y: 36, width: 292, height: 164, rx: 28 }],
    ["rect", "cloth-inner", { x: 24, y: 46, width: 272, height: 144, rx: 20 }],
  ],
  mosque: [
    ["path", "dome", { d: minaret(18) + minaret(302) }],
    ["path", "dome", { d: "M64 108C42 66 98 50 130 38C148 31 156 28 160 20C164 28 172 31 190 38C222 50 278 66 256 108Z" }],
    ["path", "dome", { d: "M31 204V116H289V204Z" }],
    ["path", "dome", { d: "M46 116V108H274V116Z" }],
    // портал с заострённой аркой — за ковриком
    ["path", "cloth-inner", { d: "M116 204V142C116 126 148 124 160 112C172 124 204 126 204 142V204" }],
    ["path", "cloth-inner", { d: "M160 30C136 48 118 74 116 104M160 30C184 48 202 74 204 104" }],
    ["path", "crescent", { d: crescent(160, 9, 9) + crescent(18, 28, 5) + crescent(302, 28, 5) }],
  ],
  bazaar: [
    ["path", "cloth-inner", { d: "M24 40V106M296 40V106" }],
    ["path", "cloth", { d: AWNING }],
    ["path", "awning", { d: AWNING_STRIPES }],
    ["path", "cloth-edge", { d: AWNING }],
    // прилавок: столешница в перспективе и передняя стенка — товары стоят на столешнице
    ["path", "counter-top", { d: "M14 132 36 104H284L306 132Z" }],
    ["rect", "cloth", { x: 14, y: 132, width: 292, height: 70, rx: 6 }],
    ["path", "cloth-inner", { d: "M26 146H294" }],
  ],
};
