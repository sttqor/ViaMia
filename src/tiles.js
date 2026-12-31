// Тайлы карты без интернета: номера клеток и до какого масштаба качать рамку города или области.
export const lng2x = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z);
export const lat2y = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
};

export const OFFLINE_MIN_ZOOM = 6; // мельче карта не открывается (minZoom), область открывается на 7
const DEEPEST = 14; // глубже у OpenFreeMap тайлов нет
const MAX_TILES = 2000; // область до z14 — это 15–20 тысяч тайлов, сотни мегабайт
// сколько МБ уйдёт из трафика: замер 31.12.2026 (выборка кусков, сжатые) плюс ~1 МБ шрифтов и значков, округлено вверх
const SIZE_MB = { osh: 5, bishkek: 7, chuy: 14, "issyk-kul": 9, naryn: 9, "jalal-abad": 11, batken: 6, talas: 5 };
export const offlineMb = (cityId) => SIZE_MB[cityId] ?? 14; // города нет в замере — называем самый большой

const tilesAt = ([w, s, e, n], z) => (lng2x(e, z) - lng2x(w, z) + 1) * (lat2y(s, z) - lat2y(n, z) + 1);

export function offlineMaxZoom(bbox) {
  let total = 0;
  for (let z = OFFLINE_MIN_ZOOM; z <= DEEPEST; z++) {
    total += tilesAt(bbox, z);
    if (total > MAX_TILES) return z - 1;
  }
  return DEEPEST;
}
