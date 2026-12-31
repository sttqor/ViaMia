// Переход между городами: горный козёл прыгает по карте областей, пока грузится карта нового города.
// Идёт вверх — видно спину, вниз — лицо, вбок — бок. На месте встаёт лицом к человеку и стоит до готовности карты.
// Чистый svg без React: вид — CityTravel.jsx, цвета — классы gt-* в CityTravel.css.
// На телефоне вместо svg-узлов — их копия в памяти (mobile/lib/CityTravel.js), поэтому узлы создаём через ownerDocument.
import { REGIONS, project } from "./kyrgyz-map.js";

const NS = "http://www.w3.org/2000/svg";
const HOP_MS = 640;
const STAND_MS = 1300; // столько козёл стоит в новом городе перед открытием карты
const MAX_MS = 12000; // карта так и не загрузилась — открываем, она сама покажет «повторить»
const LAND = 0.32; // доля прыжка на земле
const SCALE = 0.34;
const HOP_PX = 34;
const [OX, OY] = [12, 48];

const mix = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const clamp = (k) => Math.min(1, Math.max(0, k));
const keys = (k, ...frames) => {
  let i = 1;
  while (i < frames.length - 1 && k > frames[i][0]) i++;
  const [a, b] = [frames[i - 1], frames[i]];
  const q = smooth(clamp((k - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((v, j) => mix(v, b[j + 1], q));
};
const quad = (x1, y1, x2, y2, a, b) => {
  const l = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [nx, ny] = [(y1 - y2) / l, (x2 - x1) / l];
  return `M${x1 + nx * a} ${y1 + ny * a}L${x2 + nx * b} ${y2 + ny * b}L${x2 - nx * b} ${y2 - ny * b}L${x1 - nx * a} ${y1 - ny * a}Z`;
};

// Путь углом: до середины по вертикали, вбок, снова по вертикали — видно и спину (или лицо), и бок. Точки — в рамке карты.
export function hopsBetween(a, b) {
  const midY = (a[1] + b[1]) / 2;
  const corners = [a, [a[0], midY], [b[0], midY], b];
  const hops = [];
  for (let i = 1; i < corners.length; i++) {
    const [p, q] = [corners[i - 1], corners[i]];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 6) {
      if (hops.length) hops[hops.length - 1].to = q; // крошечный отрезок — не отдельный прыжок
      continue;
    }
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    const n = Math.max(1, Math.round(len / HOP_PX));
    for (let k = 0; k < n; k++) hops.push({ from: k ? hops[hops.length - 1].to : (hops.at(-1)?.to ?? p), to: k === n - 1 ? q : [mix(p[0], q[0], (k + 1) / n), mix(p[1], q[1], (k + 1) / n)], dir });
  }
  return hops;
}

function el(name, attrs, parent) {
  const e = parent.ownerDocument.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.append(e);
  return e;
}
const shape = (parent, cls, d) => el("path", { class: cls, d }, parent);

// ── вид сбоку (смотрит вправо, влево — зеркально) ──
function sideGoat(parent) {
  const g = el("g", {}, parent);
  const leg = (far) => {
    const l = el("g", {}, g);
    const cls = far ? "gt-dark" : "gt-fur";
    return { up: shape(l, cls, ""), lo: shape(l, far ? "gt-dark" : "gt-light", ""), knee: el("circle", { class: cls, r: 4.6 }, l), hoof: shape(l, "gt-horn", "M-5 -7H4L8 1H-6Z") };
  };
  const farHind = leg(true);
  const farFront = leg(true);
  const body = el("g", {}, g);
  const hind = leg(false);
  const front = leg(false);
  shape(body, "gt-dark", "M-50 -12Q-64 -22 -62 -34Q-52 -30 -43 -20Z");
  shape(body, "gt-fur", "M-52 -4C-54 -24 -34 -27 -12 -23C8 -20 22 -28 38 -26C54 -22 56 0 44 14C30 25 8 20 -10 17C-30 22 -50 18 -52 -4Z");
  shape(body, "gt-light", "M-28 17C-12 11 12 14 40 16C28 25 8 20 -10 17Q-20 20 -28 17Z");
  const head = el("g", {}, body);
  shape(head, "gt-fur", "M-20 22C-15 0 0 -22 12 -40L34 -30C31 -10 24 10 14 32Z");
  shape(head, "gt-ridge", "M24 -47C18 -78 -13 -98 -43 -78C-21 -84 3 -70 11 -42Z");
  shape(head, "gt-horn", "M15 -47C9 -78 -22 -98 -52 -78C-30 -84 -6 -70 2 -42Z");
  shape(head, "gt-ring", "M11 -60L-1 -53M4 -73L-7 -64M-8 -83L-16 -72M-22 -88L-27 -78");
  shape(head, "gt-dark", "M3 -43Q-10 -47 -17 -38Q-6 -32 5 -34Z");
  shape(head, "gt-dark", "M34 -17Q34 -4 27 4Q24 -8 25 -20Z");
  shape(head, "gt-fur", "M2 -40C6 -52 20 -52 28 -45L48 -28C52 -23 48 -17 42 -17L22 -18C8 -18 0 -28 2 -40Z");
  shape(head, "gt-light", "M37 -36L48 -28C52 -23 48 -17 42 -17L33 -17.500Q32 -28 37 -36Z");
  el("circle", { class: "gt-eye", cx: 23, cy: -37, r: 2.7 }, head);
  el("circle", { class: "gt-horn", cx: 46, cy: -25, r: 1.5 }, head);

  // колено — по двум костям, поэтому копыто стоит, а не скользит
  const place = (l, hx, hy, footX, footY, bend, thick, tilt) => {
    const [A, B] = [33, 35];
    let [dx, dy] = [footX - hx, footY - hy];
    let d = Math.hypot(dx, dy);
    if (d > A + B - 1) {
      dx *= (A + B - 1) / d;
      dy *= (A + B - 1) / d;
      d = A + B - 1;
    }
    const [fx, fy] = [hx + dx, hy + dy];
    const a = Math.acos(Math.min(1, Math.max(-1, (A * A + d * d - B * B) / (2 * A * d)))) * bend + Math.atan2(dy, dx);
    const [kx, ky] = [hx + Math.cos(a) * A, hy + Math.sin(a) * A];
    l.up.setAttribute("d", quad(hx, hy, kx, ky, thick, 4.8));
    l.lo.setAttribute("d", quad(kx, ky, fx, fy - 3, 4.4, 3.1));
    l.knee.setAttribute("cx", kx);
    l.knee.setAttribute("cy", ky);
    l.hoof.setAttribute("transform", `translate(${fx} ${fy - 1}) rotate(${tilt})`);
  };

  // t — доля прыжка, H — его высота; копыта стоят на y = 0
  function pose(t, H) {
    const stand = t < LAND;
    const s = clamp(t / LAND);
    const f = clamp((t - LAND) / (1 - LAND));
    const [y] = stand ? keys(s, [0, 0], [0.45, 11], [1, -3]) : [-3 + 3 * f - 4 * H * f * (1 - f)];
    const [r] = stand ? keys(s, [0, 9], [0.45, 3], [1, -17]) : keys(f, [0, -17], [0.45, -3], [1, 9]);
    const by = y - 67;
    const a = (r * Math.PI) / 180;
    const at = (x, q) => [x * Math.cos(a) - q * Math.sin(a), by + x * Math.sin(a) + q * Math.cos(a)];
    body.setAttribute("transform", `translate(0 ${by}) rotate(${r})`);
    const [nod] = stand ? keys(s, [0, 4], [0.4, 9], [1, 6]) : keys(f, [0, 6], [0.5, -5], [1, 4]);
    head.setAttribute("transform", `translate(38 -10) rotate(${nod})`);
    const foot = (l, hx, rest, lag, isFront, thick) => {
      const [ax, ay] = at(hx, 6);
      let [x, yy, tilt] = [rest, 0, 0];
      if (stand && isFront && s > 0.7) {
        const u = (s - 0.7) / 0.3;
        [x, yy, tilt] = [rest + 10 * u, -20 * u, 22 * u];
      } else if (!stand) {
        const g2 = clamp(f + lag * Math.sin(Math.PI * f));
        const [fx, fy, k] = isFront
          ? keys(g2, [0, rest + 10, 50, 22], [0.4, rest - 2, 38, 42], [0.75, rest + 38, 48, -16], [1, rest, 60, 0])
          : keys(g2, [0, rest, 60, 14], [0.28, rest - 42, 48, 48], [0.65, rest - 8, 34, 34], [1, rest, 60, 0]);
        [x, yy, tilt] = [fx, Math.min(0, by + fy), k];
        if (f < 0.12) yy = mix(isFront ? -20 : 0, yy, smooth(f / 0.12));
        if (f > 0.88) yy = mix(yy, 0, smooth((f - 0.88) / 0.12));
      }
      place(l, ax, ay, x, yy, isFront ? -1 : 1, thick, tilt);
    };
    foot(farHind, -34, -30, 0.05, false, 11);
    foot(farFront, 34, 40, 0.05, true, 9);
    foot(hind, -37, -42, -0.03, false, 14);
    foot(front, 31, 28, -0.03, true, 10);
  }
  return { g, pose };
}

// ── вид спереди и со спины: одна посадка, разный рисунок ──
function facingGoat(parent, back) {
  const g = el("g", {}, parent);
  const both = (p, cls, d) => [1, -1].map((m) => el("path", { class: cls, d, transform: `scale(${m} 1)` }, p));
  const leg = (x, far, thick) => ({ x, far, thick, up: shape(g, far ? "gt-dark" : "gt-fur", ""), lo: shape(g, far ? "gt-dark" : "gt-light", ""), hoof: shape(g, "gt-horn", "M-5 -8H5L7 1H-7Z") });
  const far = [leg(-10, true, 7), leg(10, true, 7)];
  const top = el("g", {}, g); // со спины голова за туловищем
  const near = back ? [leg(-20, false, 12), leg(20, false, 12)] : [leg(-18, false, 9), leg(18, false, 9)];
  const body = el("g", {}, g);
  shape(body, "gt-fur", "M0 -33C20 -33 29 -16 28 3C27 21 15 28 0 28C-15 28 -27 21 -28 3C-29 -16 -20 -33 0 -33Z");
  const head = el("g", {}, back ? top : body);
  const neckY = -30;
  shape(head, "gt-fur", "M-17 18C-14 -4 -12 -14 -10 -26H10C12 -14 14 -4 17 18Z");
  let tail = null;
  let lids = null;
  if (back) {
    shape(body, "gt-light", "M0 -12C10 -12 14 0 12 12C10 21 5 25 0 25C-5 25 -10 21 -12 12C-14 0 -10 -12 0 -12Z");
    tail = shape(body, "gt-dark", "M-6 -16Q0 -21 6 -16Q7 -2 0 8Q-7 -2 -6 -16Z");
    both(head, "gt-dark", "M9 -34Q22 -42 29 -33Q21 -25 10 -27Z"); // уши
    shape(head, "gt-dark", "M-12 -24C-14 -44 -8 -50 0 -50C8 -50 14 -44 12 -24C8 -16 -8 -16 -12 -24Z");
    both(head, "gt-horn", "M2 -46C2 -78 16 -98 32 -88C42 -80 42 -62 35 -50C36 -66 32 -76 25 -76C16 -75 13 -60 13 -42Z"); // рога загибаются к нам
    both(head, "gt-ring", "M4 -62L14 -57M9 -77L18 -69M20 -87L24 -77M34 -84L32 -74");
  } else {
    shape(body, "gt-light", "M0 -10C9 -10 13 2 11 12C9 22 5 27 0 27C-5 27 -9 22 -11 12C-13 2 -9 -10 0 -10Z");
    both(head, "gt-horn", "M1 -48C0 -80 14 -108 42 -104C30 -96 17 -78 14 -44Z");
    both(head, "gt-ring", "M3 -62L14 -59M6 -76L17 -71M13 -89L23 -82M24 -99L30 -92");
    both(head, "gt-dark", "M10 -36Q24 -45 32 -35Q23 -26 11 -28Z"); // уши
    shape(head, "gt-dark", "M-5 -4Q0 -1 5 -4Q5 9 0 17Q-5 9 -5 -4Z"); // борода
    shape(head, "gt-fur", "M0 -52C10 -52 15 -45 14 -35C13 -23 9 -14 7 -7C5 -1 -5 -1 -7 -7C-9 -14 -13 -23 -14 -35C-15 -45 -10 -52 0 -52Z");
    shape(head, "gt-light", "M0 -20C6 -20 9 -14 8 -8C6 -1 -6 -1 -8 -8C-9 -14 -6 -20 0 -20Z");
    shape(head, "gt-ring", "M0 -8V-4");
    both(head, "gt-horn", "M2 -12Q5 -14 5 -11Q4 -9 2 -10Z"); // ноздри
    lids = both(head, "gt-eye", "M6 -33A3 3.400 0 1 0 12 -33A3 3.400 0 1 0 6 -33Z");
  }

  const legs = (by, tuck) => {
    for (const l of [...far, ...near]) {
      const hip = by + 12;
      const foot = Math.min(0, by + 65 - tuck * (l.far ? 26 : 18));
      const knee = mix(hip, foot, 0.5);
      const kx = l.x * (1 + tuck * 0.35);
      l.up.setAttribute("d", quad(l.x * 0.85, hip, kx, knee, l.thick, 4.8));
      l.lo.setAttribute("d", quad(kx, knee - 2, l.x, foot - 4, 4.6, 3.4));
      l.hoof.setAttribute("transform", `translate(${l.x} ${foot - 1})`);
    }
  };
  const put = (by, squash, turn, look = 0) => {
    body.setAttribute("transform", `translate(0 ${by}) scale(${1.18 + (1 - squash) * 0.6} ${squash})`);
    const headAt = back ? `translate(${look} ${by + neckY * squash + 10}) rotate(${turn})` : `translate(${look} ${neckY + 10}) rotate(${turn})`;
    head.setAttribute("transform", headAt);
  };

  function pose(t, H) {
    const stand = t < LAND;
    const s = clamp(t / LAND);
    const f = clamp((t - LAND) / (1 - LAND));
    const [y] = stand ? keys(s, [0, 0], [0.45, 11], [1, -3]) : [-3 + 3 * f - 4 * H * f * (1 - f)];
    put(y - 65, stand ? keys(s, [0, 1], [0.45, 0.9], [1, 1.03])[0] : 1.03, 0);
    legs(y - 65, stand ? 0 : Math.sin(Math.PI * f));
    tail?.setAttribute("transform", `rotate(${stand ? 0 : 180 * Math.sin(Math.PI * f) * 0.12})`);
  }
  // стоит и ждёт: дышит, поглядывает по сторонам, моргает
  function idle(ms) {
    const breath = 1 + Math.sin(ms / 420) * 0.012;
    const look = Math.sin(ms / 900) * smooth(clamp(ms / 900));
    put(-65, breath, look * 7, look * 2);
    legs(-65, 0);
    const shut = ms % 2300 > 2170;
    lids?.forEach((e, i) => e.setAttribute("transform", `scale(${i ? -1 : 1} 1) translate(0 ${shut ? -33 * 0.88 : 0}) scale(1 ${shut ? 0.12 : 1})`));
  }
  return { g, pose, idle };
}

// в какой области точка: рисунок областей — одни прямые «M…L…», поэтому хватает счёта пересечений
const rings = (d) => d.split("M").filter(Boolean).map((r) => r.replace("Z", "").split("L").map((p) => p.trim().split(/[ ,]+/).map(Number)));
const inside = (shapes, [x, y]) =>
  shapes.reduce((on, r) => r.reduce((v, [x1, y1], i) => {
    const [x2, y2] = r[(i + 1) % r.length];
    return y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1 ? !v : v;
  }, on), false);
const SHAPES = Object.fromEntries(Object.entries(REGIONS).map(([id, d]) => [id, rings(d)]));
export const regionAt = (p) => Object.keys(SHAPES).find((id) => inside(SHAPES[id], p));

// Где стоит название: точки близко по ширине — снаружи от пути; далеко — под точкой, а у верхней, от которой путь
// идёт вниз, — сбоку внутрь. dx — сдвиг от точки, side — куда идёт текст от этого места.
const WIDE = 60;
function nameSpot(p, other) {
  const left = p[0] < other[0];
  const outside = { dx: left ? -10 : 10, side: left ? "end" : "start" };
  if (Math.abs(p[0] - other[0]) < WIDE) return { ...outside, dy: p[1] > other[1] ? 12 : -3 };
  if (other[1] - p[1] < 24) return { dx: 0, dy: 20, side: "middle" };
  return { dx: -outside.dx, dy: 4, side: left ? "start" : "end" };
}

// Кадр на весь экран w × h: путь целиком, названия не обрезаны, сверху место для заголовка и козла.
// name — размер названий в единицах рисунка, чтобы на экране всегда было 18 px.
const NAME_PX = 18;
const MAX_SCALE = 3.2; // соседние города: крупнее козёл не влезает
export function frameFor(from, to, w, h) {
  const [a, b] = [project(from), project(to)];
  const ends = a[0] < b[0] ? [[a, b, from], [b, a, to]] : [[b, a, to], [a, b, from]];
  // сколько места нужно названию наружу от крайней точки: единицы рисунка и пиксели
  const out = ends.map(([p, other, city], i) => {
    const { dx, side } = nameSpot(p, other);
    const px = (city.name || "").length * NAME_PX * 0.62;
    if (side === "middle") return [0, px / 2 + 8];
    return side === (i ? "start" : "end") ? [Math.abs(dx), px + 8] : [0, 0];
  });
  const [x1, x2] = [ends[0][0][0], ends[1][0][0]];
  const [y1, y2] = [Math.min(a[1], b[1]) - 86, Math.max(a[1], b[1]) + 40];
  const k = Math.min(MAX_SCALE, w / (x2 - x1 + 80), h / (y2 - y1), (w - out[0][1] - out[1][1]) / (x2 - x1 + out[0][0] + out[1][0]));
  const [l, r] = out.map(([units, px]) => Math.max(38, units + px / k));
  return { viewBox: [OX + (x1 - l + x2 + r - w / k) / 2, OY + y2 - h / k + (h / k - y2 + y1) * 0.4, w / k, h / k].map((v) => +v.toFixed(2)).join(" "), name: +(NAME_PX / k).toFixed(2) };
}

// from / to — { lat, lng, name }; isReady() — карта готова; onFrame — кадр нарисован. Возвращает остановку.
export function startTravel(svg, { from, to, isReady, still, onDone, onFrame }) {
  svg.replaceChildren();
  const [a, b] = [project(from), project(to)];
  const regions = el("g", { class: "gt-regions", transform: `translate(${OX} ${OY})` }, svg);
  const areas = Object.entries(REGIONS).map(([id, d]) => [id, el("path", { d }, regions)]);
  const trail = el("path", { class: "gt-trail", transform: `translate(${OX} ${OY})` }, svg);
  const ends = [[a, from, b], [b, to, a]];
  for (const [p] of ends) el("circle", { class: "gt-pin", cx: OX + p[0], cy: OY + p[1], r: 4.5 }, svg);
  const shadow = el("ellipse", { class: "gt-shadow" }, svg);
  const goat = el("g", {}, svg);
  const side = sideGoat(goat);
  const views = { right: side, left: side, up: facingGoat(goat, true), down: facingGoat(goat, false) };
  const all = [side, views.up, views.down];

  // названия — поверх козла
  for (const [p, city, other] of ends) {
    const { dx, dy, side: anchor } = nameSpot(p, other);
    el("text", { class: "gt-name", x: OX + p[0] + dx, y: OY + p[1] + dy, "text-anchor": anchor }, svg).textContent = city.name;
  }

  const hops = hopsBetween(a, b);
  const walkMs = still ? 0 : hops.length * HOP_MS;
  const started = performance.now();

  function draw(ms) {
    const walking = ms < walkMs;
    const n = Math.floor(ms / HOP_MS);
    const t = ms / HOP_MS - n;
    const f = clamp((t - LAND) / (1 - LAND));
    const hop = walking ? hops[n] : null;
    const [x, y] = hop ? [mix(hop.from[0], hop.to[0], f), mix(hop.from[1], hop.to[1], f)] : b;
    const view = views[hop ? hop.dir : "down"];
    for (const v of all) v.g.style.display = v === view ? "" : "none";
    goat.setAttribute("transform", `translate(${OX + x} ${OY + y}) scale(${hop?.dir === "left" ? -SCALE : SCALE} ${SCALE})`);
    if (hop) view.pose(t, 58);
    else view.idle(still ? 0 : ms - walkMs);
    const up = hop ? 4 * f * (1 - f) : 0;
    const wide = view === side ? 17 : 11;
    for (const [k, v] of Object.entries({ cx: OX + x, cy: OY + y + 1, rx: wide - 6 * up, ry: 3.6 - 1.4 * up })) shadow.setAttribute(k, v);
    trail.setAttribute("d", `M${a}${hops.slice(0, walking ? n : hops.length).map((h) => `L${h.to}`).join("")}L${x} ${y}`);
    const here = regionAt([x, y]);
    for (const [id, r] of areas) r.setAttribute("class", id === here ? "is-on" : "");
    onFrame?.();
  }

  let raf = 0;
  const tick = (now) => {
    const ms = Math.max(0, now - started);
    draw(ms);
    if (ms >= walkMs + STAND_MS && (isReady() || ms >= MAX_MS)) onDone?.();
    else raf = requestAnimationFrame(tick);
  };
  draw(0);
  raf = requestAnimationFrame(tick);
  const stop = () => cancelAnimationFrame(raf);
  stop.draw = (ms) => (stop(), draw(ms)); // кадр по времени — для проверки рисунка
  return stop;
}
