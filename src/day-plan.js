// Готовые дни по прогулкам города: без ИИ, по длительности и расстояниям. Общее для сайта и телефона.
import { durationMinutes } from "./i18n.js";
import { distKm } from "./routing.js";
import { inSeason } from "./tour-filter.js";

export const DAY_START = 9 * 60;
const DAY_END = 19 * 60;
const LUNCH = 11.5 * 60;
const MAX_STOPS = 5;
const MAX_VISIT = 6 * 60; // дольше — отдельный поход, а не точка дня
const MAX_SEARCH_MIN = 40; // дальше за обедом не едем
const MAX_DRIVE_MIN = 100; // и к следующему месту тоже: день не должен пройти в машине
const WALK_KMH = 4.5;
const CAR_KMH = 45; // горные дороги: средняя, а не разрешённая
const WALK_MAX_KM = 3; // дальше — на машине

// путь между двумя местами: по прямой с поправкой на улицы ×1.3
export function travel(a, b) {
  const km = distKm([a.lng, a.lat], [b.lng, b.lat]) * 1.3;
  const car = km > WALK_MAX_KM;
  return { km, car, min: (km / (car ? CAR_KMH : WALK_KMH)) * 60 };
}

const isFood = (x) => x.category === "food";
const minutes = (x) => durationMinutes(x.duration);

// день от одного места: каждый раз ближайшее, к обеду — ближайшая еда
function dayFrom(first, pool) {
  const stops = [first];
  let left = pool.filter((x) => x.id !== first.id);
  let at = DAY_START + minutes(first);
  let road = 0;
  let ate = false;
  while (stops.length < MAX_STOPS) {
    const here = stops[stops.length - 1];
    const food = !ate && at >= LUNCH;
    const next = left
      .filter((x) => isFood(x) === food)
      .map((x) => ({ x, ...travel(here, x) }))
      .filter(({ x, min }) => min <= (food ? MAX_SEARCH_MIN : MAX_DRIVE_MIN) && at + min + minutes(x) <= DAY_END)
      .sort((a, b) => a.km - b.km)[0]; // ближе, а не быстрее: иначе вместо кафе рядом — кафе за рекой на машине
    if (food) ate = true; // рядом поесть негде — идём дальше
    if (!next && food) continue;
    if (!next) break;
    stops.push(next.x);
    left = left.filter((x) => x !== next.x);
    at += next.min + minutes(next.x);
    road += next.min;
  }
  return { stops, score: at - DAY_START - 2 * road };
}

/** До `count` готовых дней: места не повторяются; многодневные прогулки и летние места не в сезон не берём. */
export function readyDays(tours, count = 2, month = new Date().getMonth()) {
  let pool = tours.filter((x) => x.lat != null && x.lng != null && minutes(x) <= MAX_VISIT && inSeason(x, month));
  const days = [];
  while (days.length < count) {
    const best = pool
      .filter((x) => !isFood(x))
      .map((x) => dayFrom(x, pool))
      .sort((a, b) => b.score - a.score)[0]; // сортировка устойчивая: при равных — раньше в каталоге
    if (!best) break;
    days.push(best.stops);
    pool = pool.filter((x) => !best.stops.includes(x));
  }
  return days;
}

// день в маршрут: свои точки не стираем — добавляем недостающее; нетронутый пример заменяем
export function takeDay(route, day, example) {
  const own = route.some((x) => !example.includes(x.id));
  return own ? [...route, ...day.filter((x) => !route.some((r) => r.id === x.id))] : day;
}

const NEAR_KM = 60; // дальше — человек ещё не приехал, «рядом с вами» было бы неправдой

/** Прогулки по расстоянию от человека: [{ tour, km }]; где он, не знаем или он далеко — порядок каталога, km: null. */
export function nearestTours(tours, me) {
  const list = tours.map((tour) => ({ tour, km: me && tour.lat != null ? distKm(me, [tour.lng, tour.lat]) : null }));
  const sorted = list.filter((x) => x.km != null).sort((a, b) => a.km - b.km);
  if (!sorted.length || sorted[0].km > NEAR_KM) return list.map((x) => ({ ...x, km: null }));
  return [...sorted, ...list.filter((x) => x.km == null)];
}
