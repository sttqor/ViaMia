import { tourLength } from "../tour-plan.js";

// Вкладки заявок «Новые / Сейчас / Скоро / Все» — общее для сайта и телефона
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_MIN = 24 * 60;

// последний день тура: трёхдневный с 27-го идёт по 29-е
export function lastDay(booking) {
  const days = booking.tour ? Math.max(1, Math.ceil(tourLength(booking.tour) / DAY_MIN)) : 1;
  return new Date(Date.parse(booking.date) + (days - 1) * DAY_MS).toISOString().slice(0, 10);
}

const byDate = (a, b) => a.date.localeCompare(b.date);

// today — день по Ошу, YYYY-MM-DD
export function filterBookings(list, filter, today) {
  if (filter === "new") return list.filter((b) => b.status === "pending");
  const confirmed = list.filter((b) => b.status === "confirmed");
  if (filter === "now") return confirmed.filter((b) => b.date <= today && lastDay(b) >= today).sort(byDate);
  if (filter === "soon") return confirmed.filter((b) => b.date > today).sort(byDate);
  return list;
}

export const emptyKey = (filter, total) =>
  ({ new: total > 0 ? "ag.bk.emptyNew" : "ag.bk.empty", now: "ag.bk.emptyNow", soon: "ag.bk.emptySoon" })[filter] || "ag.bk.empty";
