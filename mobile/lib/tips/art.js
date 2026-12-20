import { createContext, useMemo } from "react";
import { useColors } from "../theme";

// color-mix() из src/Tips.css: in srgb — смесь по каналам, in oklab — через oklab (как в браузере)
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const toHex = (rgb) => `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`;
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
function toLab(rgb) {
  const [r, g, b] = rgb.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function fromLab([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(gam);
}
const mixWith = (a, b, p) => a.map((v, i) => v * p + b[i] * (1 - p));
export const mixSrgb = (a, b, p) => toHex(mixWith(hex(a), hex(b), p));
export const mixOklab = (a, b, p) => toHex(fromLab(mixWith(toLab(hex(a)), toLab(hex(b)), p)));

const WHITE = "#FFFFFF";

// классы из src/Tips.css → атрибуты react-native-svg. Цвета — только из темы.
function artClasses(c) {
  const gold = c.gold;
  const terra = c.accent;
  const deep = c.accentDeep;
  return {
    // сцена
    cloth: { fill: c.card, stroke: c.line, strokeWidth: 1 },
    "cloth-inner": { fill: "none", stroke: c.line, strokeWidth: 1, strokeDasharray: "1 5", strokeLinecap: "round" },
    "cloth-edge": { fill: "none", stroke: c.line, strokeWidth: 1 },
    awning: { fill: terra, stroke: "none", opacity: 0.85 },
    dome: { fill: c.bg2, stroke: c.muted2, strokeWidth: 1.2, strokeLinejoin: "round" },
    crescent: { fill: c.gold, stroke: "none" },
    "counter-top": { fill: c.bg2, stroke: c.line, strokeWidth: 1 },
    // тела вращения: толстая линия снизу, заливка сверху
    "lathe-line": { strokeWidth: 3.2 },
    "lathe-fill": { stroke: "none" },
    // детали предметов
    "m-white": { fill: c.card },
    "m-crust": { fill: mixOklab(gold, WHITE, 0.65) },
    "m-bake": { fill: mixSrgb(gold, terra, 0.7) },
    "m-tea": { fill: mixSrgb(gold, deep, 0.45), opacity: 0.55 },
    "m-side": { fill: mixSrgb(gold, deep, 0.45) },
    "m-shine": { stroke: mixOklab(gold, WHITE, 0.3), strokeWidth: 3, opacity: 0.45 },
    "m-seed": { fill: c.indigo, stroke: "none" },
    "m-hole": { fill: deep, stroke: "none", opacity: 0.7 },
    "m-copper": { fill: mixSrgb(gold, terra, 0.5) },
    "m-engrave": { stroke: mixOklab(gold, WHITE, 0.3) },
    "m-sole": { fill: c.indigo },
    "m-leather": { fill: mixSrgb(deep, c.indigo, 0.7) },
    "m-scarf": { fill: terra },
    "m-flower": { fill: mixOklab(gold, WHITE, 0.4), stroke: "none" },
    "m-rug": { fill: deep },
    "m-gold-line": { stroke: gold },
    "m-cam": { fill: c.indigo },
    "m-dot-light": { fill: WHITE, stroke: "none", opacity: 0.8 },
    "m-apple": { fill: terra },
    "m-note": { fill: mixOklab(gold, WHITE, 0.35) },
    "m-note-line": { stroke: mixSrgb(gold, deep, 0.6) },
    "m-melon": { fill: mixOklab(gold, WHITE, 0.8) },
    "m-melon-in": { fill: mixOklab(gold, WHITE, 0.35), stroke: "none" },
    "m-net": { fill: "none", stroke: mixSrgb(gold, deep, 0.55), strokeWidth: 1 },
    "m-screen": { fill: c.indigo },
    "m-fill": { fill: terra, stroke: "none" },
    "m-dot": { fill: c.ink, stroke: "none" },
    "m-orn": { stroke: terra },
    "m-stitch": { strokeDasharray: "2 4", stroke: c.muted2 },
  };
}

// .table-item .art: тонкая линия цвета текста, без заливки
export const artBase = (c) => ({ fill: "none", stroke: c.ink, strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" });

export const ArtClasses = createContext({});
export function useArtClasses() {
  const c = useColors();
  return useMemo(() => artClasses(c), [c]);
}
