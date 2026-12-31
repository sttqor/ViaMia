// @ts-check
// Какой город или область ближе к человеку [lng, lat]. Отдельно от cities.js: границы областей — 36 КБ, нужны только по кнопке «где я».
import { inBox } from "./cities.js";
import { regionAt } from "./city-travel.js";
import { REGIONS, project } from "./kyrgyz-map.js";
import { distKm } from "./routing.js";

/** @param {import("./types").City[]} cities @param {import("./types").LngLat} me @returns {import("./types").City} */
export function nearestCity(cities, me) {
  const [lng, lat] = me;
  const region = regionAt(project({ lng, lat }));
  return (
    cities.find((c) => !(c.id in REGIONS) && inBox(c.bbox, me)) || // город внутри области точнее самой области
    cities.find((c) => c.id === region) ||
    [...cities].sort((a, b) => distKm(me, [a.lng, a.lat]) - distKm(me, [b.lng, b.lat]))[0]
  );
}
