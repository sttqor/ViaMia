// @ts-check
// Города: справочник (запас, если база не ответила) и чистая логика. Общее для сайта и телефона.
// Свежий список приходит из таблицы cities (fetchContent в api.js). status: off | agency | open.
import { distKm } from "./routing.js";

export const HOME_CITY = "osh"; // город старых версий: у их туров, маршрутов и броней города нет
/** @param {string} id @param {string} kind @param {string} name @param {number} lat @param {number} lng @param {number} zoom @param {string} [status] @param {import("./types").Bbox | null} [bbox] @returns {import("./types").City} */
const city = (id, kind, name, lat, lng, zoom, status = "off", bbox = null) => ({ id, kind, name, i18n: {}, lat, lng, zoom, bbox, status, version: 0 });

export const CITIES = [
  city("osh", "city", "Ош", 40.5283, 72.7985, 14, "open", [72.62, 40.43, 73.0, 40.66]),
  city("bishkek", "city", "Бишкек", 42.8765, 74.6037, 13, "open", [74.48, 42.79, 74.72, 42.96]),
  // области: точка — главный город, рамка — вся область
  city("chuy", "city", "Чуй", 42.8419, 75.3015, 7, "open", [73.14, 41.94, 77.11, 43.2]),
  city("issyk-kul", "city", "Иссык-Куль", 42.4907, 78.3936, 7, "open", [75.8, 41.47, 79.59, 42.86]),
  city("naryn", "city", "Нарын", 41.4287, 75.9911, 7, "open", [74.01, 40.69, 76.5, 42.44]),
  city("jalal-abad", "city", "Джалал-Абад", 40.9333, 73.0, 7, "open", [70.7, 40.85, 74.05, 42.04]),
  city("batken", "city", "Баткен", 40.0626, 70.8194, 7, "open", [69.3, 39.6, 72.2, 40.31]),
  city("talas", "city", "Талас", 42.5228, 72.2427, 7, "open", [71.15, 42.05, 73.07, 42.8]),
];

// названия городов и мест пути на языках приложения; чего нет — из базы (i18n), потом русское
/** @type {{ [city: string]: { [lang: string]: string } | undefined }} */
const NAMES = {
  osh: { ru: "Ош", ky: "Ош", kk: "Ош", en: "Osh", uz: "Oʻsh", tr: "Oş", de: "Osch", fr: "Och", es: "Osh", zh: "奥什", ja: "オシュ", ko: "오시" },
  bishkek: { ru: "Бишкек", ky: "Бишкек", kk: "Бішкек", en: "Bishkek", uz: "Bishkek", tr: "Bişkek", de: "Bischkek", fr: "Bichkek", es: "Biskek", zh: "比什凯克", ja: "ビシュケク", ko: "비슈케크" },
  chuy: { ru: "Чуй", ky: "Чүй", kk: "Шу", en: "Chuy", uz: "Chuy", tr: "Çuy", de: "Tschüi", fr: "Tchouï", es: "Chuy", zh: "楚河", ja: "チュイ", ko: "추이" },
  "issyk-kul": { ru: "Иссык-Куль", ky: "Ысык-Көл", kk: "Ыстықкөл", en: "Issyk-Kul", uz: "Issiqkoʻl", tr: "Issık Göl", de: "Yssykköl", fr: "Yssyk Koul", es: "Issyk-Kul", zh: "伊塞克湖", ja: "イシク・クル", ko: "이식쿨" },
  naryn: { ru: "Нарын", ky: "Нарын", kk: "Нарын", en: "Naryn", uz: "Norin", tr: "Narın", de: "Naryn", fr: "Naryn", es: "Naryn", zh: "纳伦", ja: "ナルイン", ko: "나린" },
  "jalal-abad": { ru: "Джалал-Абад", ky: "Жалал-Абад", kk: "Жалал-Абад", en: "Jalal-Abad", uz: "Jalolobod", tr: "Celalabad", de: "Dschalalabat", fr: "Djalalabad", es: "Jalal-Abad", zh: "贾拉拉巴德", ja: "ジャララバード", ko: "잘랄아바트" },
  batken: { ru: "Баткен", ky: "Баткен", kk: "Баткен", en: "Batken", uz: "Botkent", tr: "Batken", de: "Batken", fr: "Batken", es: "Batken", zh: "巴特肯", ja: "バトケン", ko: "바트켄" },
  talas: { ru: "Талас", ky: "Талас", kk: "Талас", en: "Talas", uz: "Talas", tr: "Talas", de: "Talas", fr: "Talas", es: "Talas", zh: "塔拉斯", ja: "タラス", ko: "탈라스" },
  alay: { ru: "Алай", ky: "Алай", kk: "Алай", en: "Alay", uz: "Oloy", tr: "Alay", de: "Alai", fr: "Alaï", es: "Alái", zh: "阿赖", ja: "アライ", ko: "알라이" },
};

/** @param {import("./db-types").Tables<"cities">} r @returns {import("./types").City} */
export function cityFromRow(r) {
  return { id: r.id, kind: r.kind, name: r.name, i18n: /** @type {import("./types").City["i18n"]} */ (r.i18n || {}), lat: r.center_lat, lng: r.center_lng, zoom: r.default_zoom, bbox: /** @type {import("./types").Bbox | null} */ (r.bbox), status: r.status, version: r.places_version };
}

/** @param {import("./types").City[]} cities @param {string} id @param {string} lang @returns {string} */
export function cityName(cities, id, lang) {
  const c = cities.find((x) => x.id === id);
  return NAMES[id]?.[lang] || c?.i18n?.[lang]?.name || c?.name || id;
}

/** @param {import("./types").City[]} cities */
export const openCities = (cities) => cities.filter((c) => c.kind === "city" && c.status === "open");
// ещё закрытые — «Скоро» в выборе города
/** @param {import("./types").City[]} cities */
export const soonCities = (cities) => cities.filter((c) => c.kind === "city" && c.status !== "open");
// чем интересен, одной строкой; у нового города из базы строки ещё нет — пусто
/** @param {(key: string) => string} t @param {string} id @returns {string} */
export function cityAbout(t, id) {
  const key = `city.about.${id}`;
  const text = t(key);
  return text === key ? "" : text;
}
// выбранный город; не выбран, закрыт или неизвестен — Ош
/** @param {import("./types").City[]} cities @param {string | null | undefined} id @returns {import("./types").City} */
export function currentCity(cities, id) {
  const open = openCities(cities);
  return open.find((c) => c.id === id) || open.find((c) => c.id === HOME_CITY) || CITIES[0];
}

// путь тура; у сохранённых до городов и у броней старых версий его нет — это Ош
/** @param {Pick<import("./types").Tour, "regions"> | null | undefined} tour @returns {string[]} */
export const regionsOf = (tour) => (tour?.regions?.length ? tour.regions : [HOME_CITY]);
/** @param {Pick<import("./types").Tour, "regions"> | null | undefined} tour @param {string} id */
export const inCity = (tour, id) => regionsOf(tour).includes(id);
// «Ош → Алай → Бишкек · Старт: Ош»; один город — его название. nameOf — cityName из useContent()
/** @param {import("./types").Tour} tour @param {(id: string) => string} nameOf @param {import("./types").T} t */
export function pathText(tour, nameOf, t) {
  const path = regionsOf(tour);
  const names = path.map(nameOf).join(" → ");
  return path.length > 1 ? `${names} · ${t("city.start", { city: nameOf(path[0]) })}` : names;
}
// в карточке путь нужен, только если он не очевиден: городов несколько или город не тот, что выбран
/** @param {import("./types").Tour} tour @param {string} id */
export const pathMatters = (tour, id) => regionsOf(tour).length > 1 || !inCity(tour, id);

// Маршрут один на все города, на экране — точки выбранного. shown — id, которые человек видел, next — что с ними стало;
// точки других городов и туры, которых сейчас нет в каталоге, остаются
/** @param {string[]} ids @param {string[]} shown @param {string[]} next */
export const editRoute = (ids, shown, next) => [...next, ...ids.filter((id) => !shown.includes(id) && !next.includes(id))];

// точка [lng, lat] на карте города: область — это вся её рамка, у города ещё и окрестности вокруг центра
/** @param {import("./types").Bbox | null | undefined} bbox @param {import("./types").LngLat} point @returns {boolean} */
export const inBox = (bbox, [lng, lat]) => !!bbox && lng >= bbox[0] && lat >= bbox[1] && lng <= bbox[2] && lat <= bbox[3];
/** @param {number} km @returns {(city: Pick<import("./types").City, "bbox" | "lat" | "lng">, p: import("./types").LngLat) => boolean} */
const within = (km) => (city, p) => inBox(city.bbox, p) || distKm(p, [city.lng, city.lat]) < km;
export const isNearCity = within(40); // дальше — человек не здесь, и маршрут от него не нужен
export const isInTown = within(15); // тур «в черте»: в кадр и в подсказки
// «туристы рядом» — рядом с выбранным городом, а не по всей стране
/** @template {{ lat: number, lng: number }} X @param {X[]} people @param {import("./types").City} city @returns {X[]} */
export const peopleNear = (people, city) => people.filter((p) => isNearCity(city, [p.lng, p.lat]));
// В каком открытом городе показать точку тура: она уже на этой карте — остаёмся; иначе где точка лежит, иначе ближайший город пути
/** @param {import("./types").City[]} cities @param {import("./types").City} city @param {{ lat: number, lng: number, regions?: string[] }} tour @returns {string} */
export function cityOfPoint(cities, city, tour) {
  /** @type {import("./types").LngLat} */
  const p = [tour.lng, tour.lat];
  if (isNearCity(city, p)) return city.id;
  const path = cities.filter((c) => inCity(tour, c.id)).sort((a, b) => distKm(p, [a.lng, a.lat]) - distKm(p, [b.lng, b.lat]));
  return (cities.find((c) => isNearCity(c, p)) || path[0] || city).id;
}
// по области ездят, по городу ходят
/** @param {Pick<import("./types").City, "zoom">} city */
const isRegion = (city) => city.zoom < 11;
/** @param {Pick<import("./types").City, "zoom">} city @returns {"car" | "foot"} */
export const defaultMode = (city) => (isRegion(city) ? "car" : "foot");
// с чего открыть карту: область — серединой рамки, главный город часто с краю
/** @param {Pick<import("./types").City, "bbox" | "lat" | "lng" | "zoom">} city @returns {import("./types").LngLat} */
export const mapCenter = ({ bbox, lng, lat, zoom }) => (isRegion({ zoom }) && bbox ? [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2] : [lng, lat]);
