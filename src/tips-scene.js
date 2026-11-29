// Сцены «Советов» (стол, мечеть, базар) как чистые данные, без JSX: их рисует и телефон (mobile/lib/tips).
// shortcut: пока это копия чисел из TipsParts.jsx — сайт перейдёт на этот файл одной строкой импорта, когда разрешат править TipsParts.jsx.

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

// фон сцены: [тег, класс из Tips.css, атрибуты svg]
export const BACKDROP = {
  table: [
    ["rect", "cloth", { x: 14, y: 36, width: 292, height: 164, rx: 28 }],
    ["rect", "cloth-inner", { x: 24, y: 46, width: 272, height: 144, rx: 20 }],
  ],
  mosque: [
    ["path", "cloth", { d: "M24 204V96C24 52 92 26 160 14C228 26 296 52 296 96V204Z" }],
    ["path", "cloth-inner", { d: "M36 194V98C36 62 98 38 160 27C222 38 284 62 284 98V194Z" }],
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
