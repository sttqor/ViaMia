// Иконки приложения (mobile/assets) из логотипа ViaMia — буква V-дорога с точкой (public/favicon.svg).
// Раньше там лежали заглушки шаблона Expo — и на рабочем столе, и в шторке уведомлений был чужой значок.
// Запуск: node scripts/make-app-icons.mjs
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = (f) => path.join(ROOT, "mobile/assets", f);
const TERRA = "#D4532B";
const LIGHT = "#FFFFFC";
const V = "M121 141 L256 387 L391 141";

// логотип в клетке 512; scale — для иконок android, где знак должен уместиться в безопасный круг
const mark = (scale, { bg, color = LIGHT, holes }) => {
  const t = `translate(256 256) scale(${scale}) translate(-256 -256)`;
  const cut = holes
    ? `<mask id="m"><g transform="${t}"><path d="${V}" fill="none" stroke="#fff" stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/><circle cx="391" cy="141" r="46" fill="#fff"/>
       <path d="${V}" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round" stroke-dasharray="16 22" stroke-dashoffset="-14"/><circle cx="391" cy="141" r="20" fill="#000"/></g></mask>
       <rect width="512" height="512" fill="${color}" mask="url(#m)"/>`
    : `<g transform="${t}"><path d="${V}" fill="none" stroke="${color}" stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/>
       <path d="${V}" fill="none" stroke="${TERRA}" stroke-width="7" stroke-linecap="round" stroke-dasharray="16 22" stroke-dashoffset="-14"/>
       <circle cx="391" cy="141" r="46" fill="${color}"/><circle cx="391" cy="141" r="20" fill="${TERRA}"/></g>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg ? `<rect width="512" height="512" fill="${bg}"/>` : ""}${cut}</svg>`);
};

const png = (svg, size, file, flatten) => {
  let img = sharp(svg, { density: 300 }).resize(size, size);
  if (flatten) img = img.flatten({ background: TERRA });
  return img.png().toFile(OUT(file));
};

await png(mark(1, { bg: TERRA }), 1024, "icon.png", true); // iOS и магазин — без прозрачности
await png(mark(0.6, {}), 512, "android-icon-foreground.png"); // android: знак, фон — отдельно
await png(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${TERRA}"/></svg>`), 512, "android-icon-background.png");
// одноцветный: темы android 13+ и значок в шторке уведомлений (expo-notifications) — важна только прозрачность
await png(mark(0.6, { color: "#FFFFFF", holes: true }), 432, "android-icon-monochrome.png");
await png(mark(1, { bg: TERRA }), 48, "favicon.png");
console.log("ok");
