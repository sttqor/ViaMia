// Города: справочник (запас, если база не ответила) и чистая логика. Общее для сайта и телефона.
// Свежий список приходит из таблицы cities (fetchContent в api.js). status: off | agency | open.
import { distKm } from "./routing.js";

export const HOME_CITY = "osh"; // город старых версий: у их туров, маршрутов и броней города нет
const city = (id, kind, name, lat, lng, zoom, status = "off", bbox = null) => ({ id, kind, name, i18n: {}, lat, lng, zoom, bbox, status, version: 0 });

export const CITIES = [
  city("osh", "city", "Ош", 40.5283, 72.7985, 14, "open", [72.62, 40.43, 73.0, 40.66]),
  city("bishkek", "city", "Бишкек", 42.8765, 74.6037, 13, "off", [74.48, 42.79, 74.72, 42.96]),
];

// названия городов и мест пути на языках приложения; чего нет — из базы (i18n), потом русское
const NAMES = {
  osh: { ru: "Ош", ky: "Ош", kk: "Ош", en: "Osh", uz: "Oʻsh", tr: "Oş", de: "Osch", fr: "Och", es: "Osh", zh: "奥什", ja: "オシュ", ko: "오시" },
  bishkek: { ru: "Бишкек", ky: "Бишкек", kk: "Бішкек", en: "Bishkek", uz: "Bishkek", tr: "Bişkek", de: "Bischkek", fr: "Bichkek", es: "Biskek", zh: "比什凯克", ja: "ビシュケク", ko: "비슈케크" },
  "issyk-kul": { ru: "Иссык-Куль", ky: "Ысык-Көл", kk: "Ыстықкөл", en: "Issyk-Kul", uz: "Issiqkoʻl", tr: "Issık Göl", de: "Yssykköl", fr: "Yssyk Koul", es: "Issyk-Kul", zh: "伊塞克湖", ja: "イシク・クル", ko: "이식쿨" },
  naryn: { ru: "Нарын", ky: "Нарын", kk: "Нарын", en: "Naryn", uz: "Norin", tr: "Narın", de: "Naryn", fr: "Naryn", es: "Naryn", zh: "纳伦", ja: "ナルイン", ko: "나린" },
  "jalal-abad": { ru: "Джалал-Абад", ky: "Жалал-Абад", kk: "Жалал-Абад", en: "Jalal-Abad", uz: "Jalolobod", tr: "Celalabad", de: "Dschalalabat", fr: "Djalalabad", es: "Jalal-Abad", zh: "贾拉拉巴德", ja: "ジャララバード", ko: "잘랄아바트" },
  batken: { ru: "Баткен", ky: "Баткен", kk: "Баткен", en: "Batken", uz: "Botkent", tr: "Batken", de: "Batken", fr: "Batken", es: "Batken", zh: "巴特肯", ja: "バトケン", ko: "바트켄" },
  talas: { ru: "Талас", ky: "Талас", kk: "Талас", en: "Talas", uz: "Talas", tr: "Talas", de: "Talas", fr: "Talas", es: "Talas", zh: "塔拉斯", ja: "タラス", ko: "탈라스" },
  alay: { ru: "Алай", ky: "Алай", kk: "Алай", en: "Alay", uz: "Oloy", tr: "Alay", de: "Alai", fr: "Alaï", es: "Alái", zh: "阿赖", ja: "アライ", ko: "알라이" },
};

export function cityFromRow(r) {
  return { id: r.id, kind: r.kind, name: r.name, i18n: r.i18n || {}, lat: r.center_lat, lng: r.center_lng, zoom: r.default_zoom, bbox: r.bbox, status: r.status, version: r.places_version };
}

export function cityName(cities, id, lang) {
  const c = cities.find((x) => x.id === id);
  return NAMES[id]?.[lang] || c?.i18n?.[lang]?.name || c?.name || id;
}

export const openCities = (cities) => cities.filter((c) => c.kind === "city" && c.status === "open");
// выбранный город; не выбран, закрыт или неизвестен — Ош
export function currentCity(cities, id) {
  const open = openCities(cities);
  return open.find((c) => c.id === id) || open.find((c) => c.id === HOME_CITY) || CITIES[0];
}

// путь тура; у сохранённых до городов и у броней старых версий его нет — это Ош
export const regionsOf = (tour) => (tour?.regions?.length ? tour.regions : [HOME_CITY]);
export const inCity = (tour, id) => regionsOf(tour).includes(id);
// «Ош → Алай → Бишкек · Старт: Ош»; один город — его название. nameOf — cityName из useContent()
export function pathText(tour, nameOf, t) {
  const path = regionsOf(tour);
  const names = path.map(nameOf).join(" → ");
  return path.length > 1 ? `${names} · ${t("city.start", { city: nameOf(path[0]) })}` : names;
}
// в карточке путь нужен, только если он не очевиден: городов несколько или город не тот, что выбран
export const pathMatters = (tour, id) => regionsOf(tour).length > 1 || !inCity(tour, id);

// Маршрут один на все города, на экране — точки выбранного. shown — id, которые человек видел, next — что с ними стало;
// точки других городов и туры, которых сейчас нет в каталоге, остаются
export const editRoute = (ids, shown, next) => [...next, ...ids.filter((id) => !shown.includes(id) && !next.includes(id))];

// ближайший город к точке [lng, lat]
export const nearestCity = (cities, me) => [...cities].sort((a, b) => distKm(me, [a.lng, a.lat]) - distKm(me, [b.lng, b.lat]))[0];
