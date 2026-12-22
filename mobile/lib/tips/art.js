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
    // фон сцен (src/tips-backdrops.js) — те же цвета, что .s-* в src/Tips.css
    "s-wall": { fill: c.bg2 },
    "s-stone": { fill: c.line },
    "s-dome": { fill: c.bg },
    "s-pale": { fill: c.bg, stroke: c.muted2, strokeWidth: 0.8 },
    "s-cap": { fill: c.line, stroke: c.muted2, strokeWidth: 0.9 },
    "s-sack": { fill: c.line, stroke: c.muted2, strokeWidth: 0.9 },
    "s-cloth": { fill: c.card, stroke: c.muted2, strokeWidth: 1, strokeLinejoin: "round" },
    "s-roof": { fill: mixSrgb(c.line, gold, 0.85) },
    "s-sky": { fill: mixSrgb(gold, c.card, 0.16) },
    "s-aisle": { fill: mixSrgb(c.line, c.muted2, 0.9) },
    "s-aisle-far": { fill: mixSrgb(c.line, c.muted2, 0.72) },
    "s-counter": { fill: mixSrgb(gold, c.line, 0.22), stroke: c.muted2, strokeWidth: 0.9 },
    "s-mihrab": { fill: mixSrgb(gold, c.bg2, 0.3) },
    "s-niche": { fill: mixSrgb(terra, c.bg2, 0.26) },
    "s-felt": { fill: mixSrgb(terra, c.line, 0.62) },
    "s-carpet": { fill: mixSrgb(deep, c.indigo, 0.78) },
    "s-wood": { fill: mixSrgb(gold, terra, 0.38) },
    "s-spice": { fill: mixSrgb(gold, deep, 0.45) },
    "s-basin": { fill: mixSrgb(gold, terra, 0.5), stroke: c.indigo, strokeWidth: 1 },
    "s-red": { fill: terra },
    "s-gold": { fill: gold },
    "s-dark": { fill: c.solid },
    "s-coat": { fill: c.solid },
    "s-shirt": { fill: "#fbf7ef" }, // белый войлок и рубаха — в обеих темах
    "s-skin": { fill: "#d9a577" },
    "s-apple": { fill: terra, stroke: c.bg2, strokeWidth: 1 },
    "s-pear": { fill: gold, stroke: c.bg2, strokeWidth: 1 },
    "s-melon": { fill: mixOklab(gold, WHITE, 0.8), stroke: deep, strokeWidth: 0.8 },
    "s-melon-line": { fill: "none", stroke: deep, strokeWidth: 0.7, opacity: 0.6 },
    "s-mat": { fill: deep, stroke: gold, strokeWidth: 1.4 },
    "s-lamp": { fill: gold, stroke: deep, strokeWidth: 1 },
    "s-bulb": { fill: mixSrgb(gold, WHITE, 0.45), stroke: gold, strokeWidth: 1 },
    "s-shadow": { fill: c.indigo, opacity: 0.16 },
    "s-beam": { fill: gold, opacity: 0.15 },
    "s-line": { fill: "none", stroke: c.muted2, strokeWidth: 0.9, opacity: 0.6, strokeLinecap: "round" },
    "s-frame": { fill: "none", stroke: c.muted2, strokeWidth: 1.4 },
    "s-thread": { fill: "none", stroke: c.indigo, strokeWidth: 0.8, opacity: 0.6 },
    "s-rods": { fill: "none", stroke: terra, strokeWidth: 2, opacity: 0.55 },
    "s-tunduk": { fill: "none", stroke: terra, strokeWidth: 1.6 },
    "s-ring": { fill: "none", stroke: terra, strokeWidth: 3.4 },
    "s-red-line": { fill: "none", stroke: terra, strokeWidth: 1.2 },
    "s-trim": { fill: "none", stroke: terra, strokeWidth: 1.2, strokeDasharray: "1 4", strokeLinecap: "round", opacity: 0.8 },
    "s-orn": { fill: "none", stroke: "#fbe9d6", strokeWidth: 1.2, strokeLinecap: "round" }, // вышивка на терракоте — в обеих темах
    "s-felt-orn": { fill: "none", stroke: gold, strokeWidth: 2.4, opacity: 0.55, strokeLinecap: "round" },
    "s-gold-line": { fill: "none", stroke: gold, strokeWidth: 1.8 },
    "s-lamp-ring": { fill: "none", stroke: gold, strokeWidth: 2.6 },
    "s-row": { fill: "none", stroke: gold, strokeWidth: 1.3, opacity: 0.75 },
    "s-seam": { fill: "none", stroke: gold, strokeWidth: 0.8, opacity: 0.35 },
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
    "m-wood": { fill: mixSrgb(gold, deep, 0.38), stroke: mixSrgb(gold, deep, 0.38) },
    "m-rim": { strokeWidth: 4.4 },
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
