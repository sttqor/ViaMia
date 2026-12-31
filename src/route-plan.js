import { DAY_START, travel } from "./day-plan.js";
import { durationMinutes } from "./i18n.js";

// План дня по точкам маршрута: отрезки (км; дальше 3 км — на машине), итог по времени и часы прихода (старт в 09:00).
// Общее для веба (RouteView) и телефона (mobile).

export function minutesToClock(mins) {
  const h = Math.floor(mins / 60) % 24;
  const m = Math.round(mins % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const HERE = { km: 0, car: false, min: 0 };

export function planRoute(items) {
  const legs = items.map((item, i) => (i === 0 ? HERE : travel(items[i - 1], item)));
  const totalKm = legs.reduce((a, x) => a + x.km, 0);
  const totalMin = items.reduce((a, it, i) => a + durationMinutes(it.duration) + legs[i].min, 0);
  const mins = []; // приход к точке, минут от полуночи
  let cursor = DAY_START;
  items.forEach((it, i) => {
    cursor += legs[i].min;
    mins.push(cursor);
    cursor += durationMinutes(it.duration);
  });
  return { legs, totalKm, totalMin, mins, times: mins.map(minutesToClock) };
}
