// Что известно о прогулках сверх описания: сложность, вход, сезон — и фильтры списка. Общее для сайта и телефона.
// Пусто — не знаем, на экране ничего не пишем. Сумму входа не пишем: она меняется.
import { durationMinutes } from "./i18n.js";

const EASY = 1;
const MEDIUM = 2;
const HARD = 3;

/** @type {Record<string, { level?: number, paid?: boolean, summer?: boolean, hours?: string }>} */
const WALK_FACTS = { // hours — часы самого места из OpenStreetMap
  sulaiman: { level: MEDIUM, paid: true },
  center: { level: EASY, paid: false },
  ravzat: { level: EASY, paid: false },
  "sulaiman-mosque": { level: EASY, paid: false },
  "ala-too": { level: EASY, paid: false },
  "history-museum": { level: EASY, paid: true, hours: "Tu-Su 10:00-18:00" },
  "fine-arts": { level: EASY, paid: true, hours: "Tu-Su 11:00-18:00" },
  victory: { level: EASY, paid: false },
  "ata-beyit": { level: EASY },
  burana: { level: EASY, paid: true },
  "ala-archa": { paid: true },
  nevaket: { level: EASY },
  "cholpon-ata": { level: EASY, paid: true, hours: "09:00-20:00" },
  "dungan-mosque": { level: EASY, hours: "05:00-23:00" },
  "karakol-church": { level: EASY, hours: "Mo-Sa 08:00-17:00; Su 07:00-17:00" },
  "ashlan-fu": { hours: "09:00-19:00" },
  "jeti-oguz": { level: EASY },
  skazka: { level: MEDIUM, paid: true },
  "son-kul": { summer: true },
  kochkor: { level: EASY },
  arslanbob: { level: MEDIUM },
  "sary-chelek": { paid: true },
  "saimaluu-tash": { level: HARD, summer: true },
  "manas-ordo": { level: EASY, paid: true },
  "kirov-dam": { level: EASY },
  "kan-i-gut": { level: HARD },
  "osh-bazaar": { level: EASY, paid: false, hours: "Mo-Sa 08:00-18:00" },
  boom: { level: EASY },
  suusamyr: { level: EASY },
  "ala-kul": { level: HARD, summer: true },
  "rukh-ordo": { level: EASY, paid: true },
  przhevalsky: { level: EASY, paid: true, hours: "09:00-18:00" },
  barskoon: { level: MEDIUM },
  "kel-suu": { level: HARD, summer: true },
  taylak: { level: EASY },
  toktogul: { level: EASY },
  tortgul: { level: EASY },
  chychkan: { level: EASY },
};

const NONE = {};
/** @param {{ id: string }} tour */
export const walkFacts = (tour) => WALK_FACTS[tour.id.replace(/^self-/, "")] || NONE;

// летние места: перевалы под снегом, с октября по май не советуем (в списке остаются, с пометкой)
const SUMMER = [5, 6, 7, 8]; // июнь — сентябрь
export const inSeason = (tour, month = new Date().getMonth()) => !walkFacts(tour).summer || SUMMER.includes(month);

export const isGuideRequest = (tour) => tour.id.startsWith("guide-"); // «Подобрать гида» (20261231170000_guide_requests.sql)

// фильтры списка туров: сколько времени и «легко»
const lengthOf = (tour) => {
  const min = durationMinutes(tour.duration);
  if (min <= 120) return "short";
  return min <= 300 ? "half" : "day";
};
export const NO_FILTER = { length: null, easy: false };

/** Какие фильтры есть смысл показать: те, что делят этот список. */
export function filterChips(tours) {
  const lengths = ["short", "half", "day"].filter((x) => tours.some((r) => lengthOf(r) === x));
  const easy = tours.filter((x) => walkFacts(x).level === EASY).length;
  return { lengths: lengths.length > 1 ? lengths : [], easy: easy > 0 && easy < tours.length };
}

/** Фильтра, которого нет у этого списка (сменили город), как будто нет. */
export function filterTours(tours, { length, easy }) {
  const chips = filterChips(tours);
  return tours.filter((x) => (!chips.lengths.includes(length) || lengthOf(x) === length) && (!easy || !chips.easy || walkFacts(x).level === EASY));
}

/** Подписи под фото: «легко», «лучше летом». */
export function walkNotes(tour, t) {
  const { level, summer } = walkFacts(tour);
  return [level && t(`fact.level${level}`), summer && t("fact.summer")].filter(Boolean);
}

/** Четыре факта прогулки под фото: [подпись, значение]; чего не знаем — не показываем. */
export function factRows(tour, t, length) {
  const { level, paid, summer } = walkFacts(tour);
  return [
    ["fact.time", length],
    level && ["fact.level", t(`fact.level${level}`)],
    paid != null && ["fact.entry", t(paid ? "fact.paid" : "fact.free")],
    summer && ["fact.season", t("fact.summer")],
  ].filter(Boolean).map(([key, value]) => [t(key), value]);
}
