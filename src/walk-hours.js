// Часы работы прогулок (музей, мечеть, базар): сами часы — walkFacts, из OpenStreetMap. Общее для сайта и телефона.
import { openAt, openStatus, statusText } from "./place-card.js";
import { walkFacts } from "./tour-filter.js";

/** Строка фактов «Часы работы — открыто до 18:00»; часов не знаем — ничего. */
export function hoursRow(tour, t, lang, now) {
  const st = openStatus(walkFacts(tour).hours, now);
  return st ? [[t("map.poi.hours"), statusText(st, t, lang)]] : [];
}

/** Приходим к точке в min минут от полуночи, а сегодня там закрыто — что написать; открыто или не знаем — null. */
export function closedNote(tour, min, t, now) {
  const at = openAt(walkFacts(tour).hours, min, now);
  return at && !at.open ? `${t("day.closed")} · ${at.text || t("map.open.dayOff")}` : null;
}
