// Сцены «Советов» (юрта, мечеть, базар) как чистые данные, без JSX: их рисуют сайт (src/TipsParts.jsx) и телефон (mobile/lib/tips).
export { BACKDROP } from "./tips-backdrops.js";

export const SCENE_W = 320;
export const SCENE_H = 340;
export const CARD_VIEW = "0 96 320 232"; // карточка на главной — только стол, без купола юрты

// предмет на сцене: x, y, размер (по ширине и по высоте), сдвиг подписи вниз
export const ITEMS = {
  tor: { x: 160, y: 181, sx: 0.78, sy: 0.78, label: -24 },
  teapot: { x: 92, y: 219, sx: 0.78, sy: 0.78, label: 28 },
  bread: { x: 160, y: 221, sx: 0.78, sy: 0.78, label: 29 },
  plate: { x: 230, y: 221, sx: 0.78, sy: 0.78, label: 28 },
  piala: { x: 126, y: 258, sx: 0.72, sy: 0.72, label: 21 },
  hands: { x: 206, y: 296, sx: 1.05, sy: 1.05, label: 31 },
  komuz: { x: 270, y: 142, sx: 0.8, sy: 0.8, label: 42 },
  camera: { x: 50, y: 145, sx: 0.8, sy: 0.8, label: 65 },
  scarf: { x: 273, y: 168, sx: 0.95, sy: 0.95, label: 30 },
  rug: { x: 160, y: 232, sx: 1.75, sy: 0.87, label: 37 }, // лежит на полу — по высоте сжат
  kumgan: { x: 74, y: 292, sx: 0.95, sy: 0.95, label: 38 },
  shoes: { x: 234, y: 303, sx: 0.95, sy: 0.95, label: 25 },
  scales: { x: 66, y: 176, sx: 0.95, sy: 0.95, label: 72 },
  melon: { x: 136, y: 192, sx: 0.95, sy: 0.95, label: 56 },
  money: { x: 210, y: 194, sx: 0.95, sy: 0.95, label: 54 },
  phone: { x: 276, y: 188, sx: 0.8, sy: 0.8, label: 60 },
};
export const tagWidth = (word) => word.length * 6.3 + 12; // плашка под подписью

// открытый предмет вылетает сюда и растёт во столько раз
export const FOCUS = { x: 160, y: 160 };
export const BIG = {
  tor: 1.8, teapot: 2.5, bread: 2.6, plate: 2.6, piala: 4, hands: 3.6, komuz: 2.8,
  kumgan: 2.6, scarf: 2.6, camera: 3, rug: 2, shoes: 3,
  scales: 2.5, melon: 2.8, money: 2.6, phone: 2.6,
};

export const HIT_R = 34; // радиус нажатия вокруг предмета
export const TURN = 0.012; // радиан на пиксель пальца
export const SPIN_MS = 1600; // один оборот после вылета
export const SWIPE = 0.2; // доля ширины, после которой сцена переключается
export const FLICK = 0.5; // или быстрый мах, px/мс
