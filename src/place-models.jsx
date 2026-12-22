// Модели для мечети и базара — по тем же правилам, что предметы дастархана (см. table-models.jsx).
const TAU = Math.PI * 2;

// гравировка на кумгане — ромб с усиками
const engrave = () => <path className="m-engrave" d="M-6 0 0-4 6 0 0 4ZM-11 0h-2M11 0h2" />;

// туфля сверху: носок вверх; подошва и верх — два слоя, между ними видна толщина
const SHOE = "M0-15C5.5-15 6.8-9 6.3-2C5.8 6 5.6 12 0 13.5C-5.6 12-5.8 6-6.3-2C-6.8-9-5.5-15 0-15Z";
const shoe = (x, z, r) => [
  { kind: "flat", p: [x, 4, z], el: <path className="m-sole" d={SHOE} transform={`rotate(${r})`} /> },
  {
    kind: "flat", p: [x, -1, z],
    el: (
      <g transform={`rotate(${r}) scale(.93)`}>
        <path className="m-leather" d={SHOE} />
        <ellipse className="m-sole" cy="5" rx="3.8" ry="6" />
      </g>
    ),
  },
];

// купюра: рамка, овал-водяной знак, узор слева
const note = (r, dx = 0, dy = 0) => (
  <g transform={`translate(${dx} ${dy}) rotate(${r})`}>
    <rect className="m-note" x="-26" y="-13" width="52" height="26" rx="2" />
    <rect className="m-note-line" x="-22.5" y="-9.5" width="45" height="19" rx="1" />
    <ellipse className="m-note-line" cx="12" rx="5.5" ry="7" />
    <path className="m-orn" d="M-14-5-8 0-14 5-20 0Z" />
  </g>
);

const RUG_FRINGE = Array.from({ length: 11 }, (_, i) => `M${-20 + i * 4}-35v-4M${-20 + i * 4} 35v4`).join("");
const SCARF_FRINGE = Array.from({ length: 13 }, (_, i) => {
  const t = i / 12;
  return `M${(-30 + 30 * t).toFixed(1)} ${(-12 + 32 * t).toFixed(1)}l-2.4 1.6M${(30 - 30 * t).toFixed(1)} ${(-12 + 32 * t).toFixed(1)}l2.4 1.6`;
}).join("");

// комуз: спереди кузов-груша, гриф и головка одним контуром. Кузов сзади выпуклый — слои к спинке меньше; гриф тонкий
const KOMUZ = "M-2.4-28-3.6-41H3.6L2.4-28V-8C3-2 7 1 10 9C15 23 11 36 0 36C-11 36-15 23-10 9C-7 1-3-2-2.4-8Z";
const KOMUZ_BODY = "M0 1C5 1 8 4 10 9C15 23 11 36 0 36C-11 36-15 23-10 9C-8 4-5 1 0 1Z";
const KOMUZ_WOOD = [
  ...Array.from({ length: 9 }, (_, i) => [i - 5, KOMUZ_BODY, `translate(0 21) scale(${Math.sqrt(1 - ((8 - i) / 9) ** 2).toFixed(3)}) translate(0 -21)`]),
  ...[1.5, 2.5, 3.5].map((z) => [z, KOMUZ]),
].flatMap(([z, d, transform]) => [
  { kind: "wall", rim: true, p: [0, 0, z], el: <path className="m-rim" d={d} transform={transform} /> },
  { kind: "wall", p: [0, 0, z], el: <path className="m-wood" d={d} transform={transform} /> },
]);

// шкура волка: половина контура, вторая — зеркально; голова отдельно, чуть выступает
const both = (pts) => `M${[...pts, ...pts.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map((p) => p.join(" ")).join("L")}Z`;
const WOLF = both([[0, -28], [9, -27], [15, -22], [24, -25], [31, -21], [30, -15], [24, -15], [18, -10], [16, -5], [18, -2], [15, 2], [17, 6], [16, 11], [23, 16], [30, 24], [28, 30], [21, 27], [14, 21], [7, 22], [5, 26], [8, 33], [5, 40], [0, 47]]);
const WOLF_BACK = both([[0, -20], [6, -17], [8, -8], [6, 2], [8, 11], [4, 19], [2, 27], [3, 35], [0, 40]]);
const WOLF_HEAD = both([[0, -37], [4, -37], [9, -45], [12, -34], [15, -27], [11, -25], [10, -21], [5, -19], [3, -12], [0, -10]]);

export const PLACE_MODELS = {
  // ── юрта
  komuz: {
    e: 0.05, min: 0, max: 0.6,
    parts: [
      { kind: "wall", p: [0, -35, 2], el: <path d="M-8-3H8M-8 1H8M-8 5H0" /> },
      ...KOMUZ_WOOD,
      {
        kind: "wall", face: true, a: 0, p: [0, 0, 4],
        el: (
          <>
            <path className="m-copper" d={KOMUZ} />
            <path className="m-orn" d="M-6 14 0 9 6 14 0 19Z" />
            <path className="m-engrave" d="M-1.5-37V28M0-37V28M1.5-37V28" />
            <path d="M-5 28H5" />
          </>
        ),
      },
    ],
  },
  wolf: {
    e: 0.05, min: 0, max: 0.6,
    parts: [
      { kind: "wall", p: [0, 0, -1], el: <path className="m-crust" d={WOLF} /> },
      { kind: "wall", face: true, a: 0, p: [0, 0, 1], el: <><path className="m-fur" d={WOLF} /><path className="m-fur-dark" d={WOLF_BACK} /></> },
      ...[2, 3.5].map((z) => ({ kind: "wall", p: [0, 0, z], el: <path className="m-fur" d={WOLF_HEAD} /> })),
      {
        kind: "wall", face: true, a: 0, p: [0, 0, 5],
        el: (
          <>
            <path className="m-fur" d={WOLF_HEAD} />
            <path className="m-fur-light" d="M0-27 6-23 5-19 3-12 0-10-3-12-5-19-6-23Z" />
            <path className="m-seed" d="M-2.6-14H2.6L0-10.5Z" />
            <path d="M-8-27.5-4-26M8-27.5 4-26" />
          </>
        ),
      },
    ],
  },
  // ── мечеть
  kumgan: {
    e: 0.25, min: 0.05, max: 0.8,
    parts: [
      { kind: "wall", p: [10, -2, 0], el: <path className="m-copper" d="M0-10C12-12 14 10 0 14V10C9 8 8-7 0-6Z" /> },
      { kind: "wall", p: [-10, 2, 0], el: <path className="m-copper" d="M2 2C-4 0-6-8-10-16C-11-19-13-21-15-22L-14-24C-11-22-8-19-7-16C-4-9-1-4 3-3Z" /> },
      { kind: "lathe", cls: "m-copper", p: [0, 18.5, 0], profile: [[6, 17.5], [8, 19.5], [7, 20.5]] },
      { kind: "lathe", cls: "m-copper", p: [0, 6, 0], profile: [[5, -7], [10, -4.5], [13.3, 0], [14, 5], [13, 10.5], [9.5, 15.5], [5, 17.8]] },
      { kind: "wall", face: true, a: 0, p: [0, 6, 13.6], el: engrave() },
      { kind: "wall", face: true, a: Math.PI, p: [0, 6, -13.6], el: engrave() },
      { kind: "lathe", cls: "m-copper", p: [0, -12, 0], profile: [[4.5, -18], [3.2, -15], [3, -12], [3.6, -9], [5, -6.5]] },
      { kind: "sprite", p: [0, -19, 0], el: <circle className="m-copper" cy="-2.5" r="1.8" /> },
    ],
  },
  shoes: { e: 0.9, min: 0.35, max: 1.45, parts: [...shoe(-8, 0, -6), ...shoe(8, 1, 5)] },
  scarf: {
    e: 0.9, min: 0.35, max: 1.45,
    parts: [
      { kind: "flat", p: [0, 2, 0], el: <path className="m-scarf" d="M-30-12H30L0 20Z" /> },
      {
        kind: "flat", p: [0, -1, -1],
        el: (
          <>
            <path className="m-scarf" d="M-28-12H28L0 18Z" />
            <path className="m-engrave" d="M-21-7H21L0 12Z" />
            {[[-12, -3], [0, -3], [12, -3], [-6, 4], [6, 4]].map(([x, y], i) => (
              <path key={i} className="m-flower" transform={`translate(${x} ${y})`} d="M0-3 1 0 0 3-1 0ZM-3 0 0-1 3 0 0 1Z" />
            ))}
            <path d={SCARF_FRINGE} />
          </>
        ),
      },
    ],
  },
  rug: {
    e: 1, min: 0.35, max: 1.45,
    parts: [
      {
        kind: "flat", p: [0, 0, 0],
        el: (
          <>
            <path d={RUG_FRINGE} />
            <rect className="m-rug" x="-22" y="-35" width="44" height="70" rx="2" />
            <rect className="m-gold-line" x="-18" y="-31" width="36" height="62" rx="1" />
            <path className="m-gold-line" d="M-12 25V-8Q-12-24 0-26Q12-24 12-8V25Z" />
            <path className="m-gold-line" d="M0-17 3-13 0-9-3-13Z" />
          </>
        ),
      },
    ],
  },
  camera: {
    e: 0.3, min: 0.05, max: 1,
    parts: [
      { kind: "wall", face: true, a: Math.PI, p: [0, 0, -6], el: <><rect className="m-cam" x="-20" y="-10" width="40" height="20" rx="3" /><rect className="m-sole" x="-12" y="-6" width="20" height="12" rx="1.5" /></> },
      { kind: "wall", face: true, a: -Math.PI / 2, p: [-20, 0, 0], el: <rect className="m-cam" x="-6" y="-10" width="12" height="20" rx="2" /> },
      { kind: "wall", face: true, a: Math.PI / 2, p: [20, 0, 0], el: <rect className="m-cam" x="-6" y="-10" width="12" height="20" rx="2" /> },
      { kind: "flat", p: [0, -10, 0], el: <rect className="m-cam" x="-20" y="-6" width="40" height="12" rx="3" /> },
      { kind: "sprite", p: [-7, -12, 0], el: <path className="m-cam" d="M-6 2-4-3H4L6 2Z" /> },
      { kind: "sprite", p: [12, -11, 1], el: <rect className="m-copper" x="-3" y="-2" width="6" height="3" rx="1" /> },
      { kind: "wall", face: true, a: 0, p: [0, 0, 6], el: <rect className="m-cam" x="-20" y="-10" width="40" height="20" rx="3" /> },
      { kind: "sprite", p: [2, 1, 10], el: <><circle className="m-cam" r="8.5" /><circle className="m-white" r="5.5" /><circle className="m-sole" r="3.2" /><circle className="m-dot-light" cx="-1.2" cy="-1.2" r="1" /></> },
    ],
  },

  // ── базар
  scales: {
    e: 0.3, min: 0.05, max: 0.9,
    parts: [
      { kind: "sprite", p: [0, 20, 0], el: <path className="m-copper" d="M-13 1C-13-3-7-4 0-4S13-3 13 1Z" /> },
      { kind: "sprite", p: [0, 2, 0], el: <rect className="m-copper" x="-1.6" y="-16" width="3.2" height="34" rx="1" /> },
      { kind: "wall", p: [0, -14, 0], el: <><path d="M-26 0H26" /><circle className="m-copper" r="2.4" /><path className="m-copper" d="M-2.5-4h5L0-9Z" /></> },
      ...[-1, 1].flatMap((sx) => [
        { kind: "wall", p: [26 * sx, -4, 0], el: <path d="M-8 9L0-10 8 9" /> },
        { kind: "flat", p: [26 * sx, 5, 0], el: <circle className="m-copper" r="9" /> },
      ]),
      { kind: "sprite", p: [-26, 1, 0], el: <circle className="m-apple" r="4.5" /> },
    ],
  },
  money: {
    e: 0.9, min: 0.35, max: 1.45,
    parts: [
      { kind: "flat", p: [0, 2, 0], el: note(-14, -4, 2) },
      { kind: "flat", p: [0, 0, 0], el: note(4) },
      { kind: "flat", p: [0, -2, 0], el: note(18, 5, -2) },
      { kind: "flat", p: [24, 2, 14], el: <circle className="m-copper" r="6" /> },
      { kind: "flat", p: [24, 0, 14], el: <><circle className="m-copper" r="6" /><circle r="3.6" /></> },
    ],
  },
  melon: {
    e: 0.2, min: 0, max: 0.4,
    parts: [
      { kind: "sprite", p: [0, 0, 0], el: <circle className="m-melon" r="18" /> },
      // сетка на корке — меридианы шара, при повороте плывут как на настоящем
      ...Array.from({ length: 8 }, (_, i) => ({ kind: "meridian", r: 18, a: (i / 8) * TAU, p: [0, 0, 0] })),
      {
        kind: "sprite", p: [24, 10, 10],
        el: (
          <>
            <path className="m-melon" d="M-12 4C-8-7 8-7 12 4Z" />
            <path className="m-melon-in" d="M-9.5 3C-6-4 6-4 9.5 3Z" />
          </>
        ),
      },
    ],
  },
  phone: {
    e: 0.2, min: 0, max: 0.8,
    parts: [
      { kind: "wall", face: true, a: Math.PI, p: [0, 0, -2], el: <><rect className="m-white" x="-11" y="-20" width="22" height="40" rx="4" /><rect className="m-cam" x="-7" y="-16" width="7" height="10" rx="2" /><circle className="m-sole" cx="-3.5" cy="-13.5" r="1.6" /><circle className="m-sole" cx="-3.5" cy="-8.5" r="1.6" /></> },
      { kind: "wall", face: true, a: -Math.PI / 2, p: [-11, 0, 0], el: <rect className="m-white" x="-2" y="-19" width="4" height="38" rx="2" /> },
      { kind: "wall", face: true, a: Math.PI / 2, p: [11, 0, 0], el: <rect className="m-white" x="-2" y="-19" width="4" height="38" rx="2" /> },
      { kind: "wall", face: true, a: 0, p: [0, 0, 2], el: <><rect className="m-white" x="-11" y="-20" width="22" height="40" rx="4" /><rect className="m-screen" x="-9" y="-17" width="18" height="34" rx="2" /><path className="m-engrave" d="M-3-14.5H3" /></> },
    ],
  },
};
