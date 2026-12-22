// Знаки приложения как данные svg (без JSX): түндүк и полоска «кочкор мүйүз».
// Те же линии, что в public/tunduk.svg и public/ornament-band.svg; их рисует телефон (mobile/lib/Status.js).

export const TUNDUK = {
  viewBox: "0 0 200 200",
  rings: [
    { r: 84, width: 3 },
    { r: 74, width: 1.5 },
  ],
  lines: {
    width: 2,
    d:
      "M100 27V173 M27 100H173 M72 32Q62 100 72 168 M128 32Q138 100 128 168 M32 72Q100 62 168 72 M32 128Q100 138 168 128 " +
      "M100 2V15 M100 185V198 M2 100H15 M185 100H198 M74 6L72.8 21 M72.8 179L74 194 M126 6L127.2 21 M127.2 179L126 194 " +
      "M6 74L21 72.8 M179 72.8L194 74 M6 126L21 127.2 M179 127.2L194 126",
  },
};

// один повтор полоски 32×12, линия 1.4
export const ORN_BAND = {
  w: 32,
  h: 12,
  width: 1.4,
  d: ["M0 6C4 0 10 0 10 5C10 8 6 8 6 6", "M32 6C28 0 22 0 22 5C22 8 26 8 26 6", "M10 5C12 11 20 11 22 5"],
};

// знак оценки — маленькая юрта: купол с түндүком, стены, дверь, пояс (5 штук = оценка)
export const RATE_YURT = {
  viewBox: "0 0 100 100",
  body: "M10 58Q18 32 40 22H60Q82 32 90 58H84V86H16V58Z", // купол + стены одним контуром
  door: "M43 86V69Q50 63 57 69V86Z",
  band: "M16 58H84 M40 22Q34 40 32 58 M60 22Q66 40 68 58", // пояс и два ребра купола
};

// «кочкор мүйүз» — бараньи рога, главный узор шырдака: одна пара с центром в x, y; s — размер, a — поворот в радианах
export const horn = (x, y, s, a = 0) => {
  const cos = Math.cos(a) * s;
  const sin = Math.sin(a) * s;
  const p = (dx, dy) => `${+(x + dx * cos - dy * sin).toFixed(1)} ${+(y + dx * sin + dy * cos).toFixed(1)}`;
  const side = (k) => `M${p(8 * k, 3)}C${p(9 * k, -4)} ${p(2 * k, -5)} ${p(2 * k, 0)}C${p(2 * k, 2)} ${p(5 * k, 2)} ${p(5 * k, 0)}`;
  return `${side(-1)}${side(1)}M${p(0, -5)}L${p(0, 4)}`;
};
// венок из n пар рогов вокруг точки, остриём наружу — розетка на карточке профиля
export const hornRing = (cx, cy, r, n, s) =>
  Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).map((a) => horn(cx + r * Math.sin(a), cy - r * Math.cos(a), s, a)).join("");
