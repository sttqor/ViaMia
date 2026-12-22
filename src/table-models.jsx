// Предметы дастархана как маленькие 3D-модели: у каждой части есть точка в пространстве (x, y вниз, z к зрителю).
// Поворот (yaw) и наклон камеры (tilt) пересчитывают положение частей и порядок, кто кого закрывает.
// Виды частей: sprite — объёмное тело (всегда лицом к нам), flat — лежит горизонтально (диск, подушка),
// wall — плоская картинка на вертикальной стене, смотрит в сторону a (0 — к нам); face — не видна со спины.
import { NAN } from "./nan-shape.js";
import { PLACE_MODELS } from "./place-models.jsx";
import { Q0, mApply, qMat, qMul, qTurn } from "./quat.js";

const TAU = Math.PI * 2;

// ладонь к нам, пальцы вверх; большой палец прижат к ладони, с ложбинкой у указательного
const HAND =
  "M-7 20L-8.6 8C-9.4 4-9.5 0-9.5-3V-9.7A2.25 2.25 0 0 1-5-9.7V-14.7A2.25 2.25 0 0 1-.5-14.7V-16.7A2.25 2.25 0 0 1 4-16.7V-14.7A2.25 2.25 0 0 1 8.5-14.7V2.5C9.6 1.2 10.6-1 11.2-3.4A2.1 2.1 0 0 1 15.1-2.4C14.6 1.5 13.2 6 10.6 10.5L8 20Z";
const HAND_LINES = "M-5-9.7V-4M-.5-14.7V-4.5M4-14.7V-4M9.5 6C7 7.5 5.5 11 5.5 15";
const Hand = ({ flip }) => (
  <g transform={flip ? "scale(-1 1) rotate(7)" : "rotate(7)"}>
    <path className="m-white" d={HAND} />
    <path d={HAND_LINES} />
  </g>
);

// боорсок — пухлый квадратик теста, у каждого свой поворот
const Boorsok = ({ r }) => (
  <g transform={`rotate(${r})`}>
    <path className="m-bake" d="M-6-5Q0-7.6 6-5Q8.2 0 6 5Q0 7.6-6 5Q-8.2 0-6-5Z" />
    <path d="M-2.6-1.2Q0 1.2 2.6-1.2" />
  </g>
);
const BOORSOK = [
  [-12, -2, -7, 10], [3, -2, -11, -18], [14, -2, -1, 25], [-14, -2, 7, -8],
  [1, -2, 4, 40], [12, -2, 11, -30], [-4, -8, -2, 5], [6, -8, 3, -22],
];

const Horns = () => <path className="m-orn" d="M-6 3C-6-2-2-4 0-1 2-4 6-2 6 3M-6 3C-6 1-4 0-3 1.5M6 3C6 1 4 0 3 1.5" />;

const MODELS = {
  ...PLACE_MODELS,
  tor: {
    e: 0.7, min: 0.3, max: 1.45,
    parts: [
      { kind: "flat", p: [0, 5, 0], el: <rect className="m-white" x="-42" y="-22" width="84" height="44" rx="12" /> },
      {
        kind: "flat", p: [0, -5, 0],
        el: (
          <>
            <rect className="m-white" x="-42" y="-22" width="84" height="44" rx="12" />
            <rect className="m-stitch" x="-34" y="-14" width="68" height="28" rx="7" />
            <path className="m-orn" d="M0-8 10 0 0 8-10 0Z" />
            <circle className="m-dot" r="1.6" />
          </>
        ),
      },
    ],
  },
  teapot: {
    e: 0.3, min: 0.05, max: 0.8,
    parts: [
      { kind: "wall", p: [19, 1, 0], el: <path className="m-white" d="M0-9C11-10 13 9 0 10.5V6.5C8 6 8.5-5 0-5Z" /> },
      { kind: "wall", p: [-17, 2, 0], el: <path className="m-white" d="M3-3C-4-3-7-9-10-15L-13.5-16.5C-12-14-11.5-12.5-11-11-8-3-5 4 3 5Z" /> },
      { kind: "lathe", cls: "m-white", p: [0, 19.5, 0], profile: [[8, 18.5], [9.5, 20], [8.5, 21]] },
      { kind: "lathe", cls: "m-white", p: [0, 2, 0], profile: [[9.5, -15], [13.5, -12], [17, -6.5], [18.8, 0], [18.6, 6], [16, 12], [11, 17], [6, 19.2]] },
      { kind: "wall", face: true, a: 0, p: [0, 4, 18.6], el: <Horns /> },
      { kind: "wall", face: true, a: Math.PI, p: [0, 4, -18.6], el: <Horns /> },
      { kind: "flat", p: [0, -15, 0], el: <><circle className="m-white" r="10" /><circle r="6" /></> },
      { kind: "sprite", p: [0, -17, 0], el: <circle className="m-white" cy="-2" r="2.8" /> },
    ],
  },
  bread: {
    e: 0.9, min: 0.35, max: 1.45,
    parts: [
      { kind: "flat", p: [0, 4, 0], el: <path className="m-side" d={NAN.edge} /> },
      {
        kind: "flat", p: [0, -1, 0],
        el: (
          <>
            <path className="m-bake" d={NAN.edge} />
            <path className="m-shine" d="M-23-13C-17-22-7-26 4-25.5" />
            {NAN.seeds.map(([x, y, r], i) => <ellipse key={i} className="m-seed" rx="1.2" ry="0.6" transform={`translate(${x} ${y}) rotate(${r})`} />)}
            <path className="m-crust" d={NAN.middle} />
            {NAN.holes.map(([x, y], i) => <circle key={i} className="m-hole" cx={x} cy={y} r="0.9" />)}
          </>
        ),
      },
    ],
  },
  plate: {
    e: 0.9, min: 0.35, max: 1.45,
    parts: [
      { kind: "flat", l: -1, p: [0, 6, 0], el: <circle className="m-white" r="31" /> },
      { kind: "flat", l: -1, p: [0, 4, 0], el: <><circle className="m-white" r="31" /><circle r="22" /></> },
      ...BOORSOK.map(([x, y, z, r]) => ({ kind: "sprite", p: [x, y, z], el: <Boorsok r={r} /> })),
    ],
  },
  piala: {
    e: 0.4, min: 0.1, max: 0.9,
    parts: [
      { kind: "lathe", cls: "m-white", p: [0, 13, 0], profile: [[5.5, 11.5], [6.5, 13.5], [7, 14.5]] },
      { kind: "lathe", cls: "m-white", p: [0, 2, 0], profile: [[17, -6], [16.4, -1.5], [14.8, 2.5], [12, 6.5], [8, 10], [4.5, 11.8]] },
      ...Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * TAU;
        return { kind: "wall", face: true, a, p: [13.5 * Math.sin(a), 2, 13.5 * Math.cos(a)], el: <path className="m-fill" d="M0-3 3 0 0 3-3 0Z" /> };
      }),
      { kind: "flat", p: [0, -6, 0], el: <><circle className="m-white" r="17" /><circle className="m-tea" r="14" /></> },
    ],
  },
  hands: {
    e: 0.12, min: 0, max: 0.5,
    parts: [
      { kind: "wall", a: -0.35, p: [-11, 0, 0], el: <Hand flip /> },
      { kind: "wall", a: 0.35, p: [11, 0, 0], el: <Hand /> },
    ],
  },
};

const n = (v) => v.toFixed(3);

// плоская деталь в пространстве: локальные оси u, v (рисунок) и точка p → матрица svg
const card = (m, u, v, p) => {
  const [ux, uy] = mApply(m, u);
  let [vx, vy] = mApply(m, v);
  const det = ux * vy - uy * vx;
  if (Math.abs(det) < 0.02) {
    // ребром к нам: чуть «раскрыть», иначе svg не рисует вырожденную матрицу
    const s = det < 0 ? -1 : 1;
    vx -= uy * 0.02 * s;
    vy += ux * 0.02 * s;
  }
  return `matrix(${n(ux)} ${n(uy)} ${n(vx)} ${n(vy)} ${n(p[0])} ${n(p[1])})`;
};

// профиль [радиус, высота] → частые срезы (линейно между точками)
function slices(profile, step = 1.2) {
  const out = [];
  for (let k = 0; k < profile.length - 1; k++) {
    const [r0, y0] = profile[k];
    const [r1, y1] = profile[k + 1];
    const cnt = Math.max(1, Math.ceil(Math.abs(y1 - y0) / step));
    for (let j = 0; j < cnt; j++) out.push([r0 + ((r1 - r0) * j) / cnt, y0 + ((y1 - y0) * j) / cnt]);
  }
  out.push(profile[profile.length - 1]);
  return out;
}

// q — поворот пальцем (Q0 — как лежит на столе). Весь предмет поворачивается одной матрицей,
// поэтому части не разъезжаются ни при каком повороте.
export function TableModel({ id, q = Q0 }) {
  const md = MODELS[id];
  const m = qMat(qMul(q, qTurn(Q0, 0, md.e))); // e — наклон, под которым предмет виден на столе
  const out = [];
  md.parts.forEach((pt, i) => {
    const P = mApply(m, pt.p);
    if (pt.kind === "lathe") {
      // тело вращения (пиала, чайник): стопка горизонтальных срезов. Сначала все срезы с толстой линией,
      // поверх — те же срезы без линии: снаружи остаётся только общий контур, как у рисунка
      const rings = slices(pt.profile).map(([r, y]) => ({ r, tf: card(m, [1, 0, 0], [0, 0, 1], mApply(m, [0, y, 0])) }));
      out.push({
        i, l: 0, depth: P[2],
        node: (
          <g key={i}>
            <g className="lathe-line">{rings.map((o, k) => <circle key={k} className={pt.cls} r={o.r} transform={o.tf} />)}</g>
            <g className="lathe-fill">{rings.map((o, k) => <circle key={k} className={pt.cls} r={o.r} transform={o.tf} />)}</g>
          </g>
        ),
      });
      return;
    }
    if (pt.kind === "sprite") {
      out.push({ i, l: 0, depth: P[2], node: <g key={i} transform={`translate(${n(P[0])} ${n(P[1])})`}>{pt.el}</g> });
      return;
    }
    // плоскость: лежит (flat) или стоит стеной, повёрнутой на угол a (wall, meridian)
    const a = pt.a || 0;
    const flat = pt.kind === "flat";
    const u = flat ? [1, 0, 0] : [Math.cos(a), 0, -Math.sin(a)];
    const v = flat ? [0, 0, 1] : [0, 1, 0];
    const normal = flat ? [0, -1, 0] : [Math.sin(a), 0, Math.cos(a)];
    // подложка (тарелка): сверху — под всем, снизу — поверх всего
    // rim — толстый контур силуэта, всегда под остальными частями
    const l = pt.rim ? -2 : pt.l ? (mApply(m, normal)[2] >= 0 ? pt.l : -pt.l) : 0;
    if (pt.kind === "meridian") {
      // линия на шаре от полюса до полюса: рисуем ту половину, что смотрит на нас
      const side = mApply(m, u)[2] >= 0 ? 1 : 0;
      const d = `M0 ${-pt.r}A${pt.r} ${pt.r} 0 0 ${side} 0 ${pt.r}`;
      out.push({ i, l, depth: P[2] + pt.r * 0.5, node: <path key={i} className="m-net" transform={card(m, u, v, P)} d={d} /> });
      return;
    }
    if (pt.face && mApply(m, normal)[2] < 0.05) return; // узор со спины не виден
    out.push({ i, l, depth: P[2], node: <g key={i} transform={card(m, u, v, P)}>{pt.el}</g> });
  });
  return out.sort((x, y) => x.l - y.l || x.depth - y.depth || x.i - y.i).map((o) => o.node);
}
