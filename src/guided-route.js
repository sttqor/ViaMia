// @ts-check
// Чистая часть вкладки «Маршрут» с гидом (без JSX): её берёт и сайт, и телефон.
import { dayCount, tourLength } from "./tour-plan.js";

export const TZ = "Asia/Bishkek";
/** @type {(import("./types").BookingStatus | undefined)[]} */
export const ACTIVE = ["pending", "confirmed", undefined];
/** @param {Date} d */
export const dayKey = (d) => d.toLocaleDateString("en-CA", { timeZone: TZ });

// какой пункт программы идёт сейчас (только в день тура): последний, чьё время уже наступило
/** @param {import("./types").PlanItem[]} plan */
export function nowIndex(plan) {
  if (dayCount(plan) > 1) return -1; // тур на несколько дней: по одному времени день не угадать
  const hm = new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
  let at = -1;
  plan.forEach((p, i) => {
    if (/^\d{1,2}:\d{2}$/.test(p.time || "") && (p.time || "").padStart(5, "0") <= hm) at = i;
  });
  return at;
}

// сколько длится тур: от первого до последнего пункта программы, а без времени в программе — из карточки тура
/** @param {import("./types").Tour} exp @param {import("./types").PlanItem[]} plan */
export function tourMinutes(exp, plan) {
  if (dayCount(plan) > 1) return tourLength(exp);
  const ts = plan
    .map((p) => /^(\d{1,2}):(\d{2})$/.exec(p.time || ""))
    .filter((m) => m !== null)
    .map((m) => Number(m[1]) * 60 + Number(m[2]));
  if (ts.length > 1 && ts[ts.length - 1] > ts[0]) return ts[ts.length - 1] - ts[0];
  return exp.duration ? tourLength(exp) : 0;
}

// предстоящие брони (ждут ответа или подтверждены, дата не прошла), ближайшая — первой; wanted — туры маршрута без брони
/** @param {import("./types").Booking[]} bookings @param {import("./types").Tour[]} routeItems */
export function splitTrips(bookings, routeItems) {
  const today = dayKey(new Date());
  const upcoming = bookings.filter((b) => ACTIVE.includes(b.status) && !(b.date < today)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const booked = new Set(upcoming.map((b) => b.exp?.id));
  return { next: upcoming[0], rest: upcoming.slice(1), wanted: routeItems.filter((e) => !e.selfGuided && !booked.has(e.id)) };
}

// туры маршрута без брони — их можно забронировать разом (все, кроме самостоятельных прогулок)
/** @param {import("./types").Booking[]} bookings @param {import("./types").Tour[]} routeItems */
export const bookableInRoute = (bookings, routeItems) => splitTrips(bookings, routeItems).wanted;
