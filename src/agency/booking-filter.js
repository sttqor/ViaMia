import { groupLimit } from "../group-limit.js";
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

// цифра на вкладке — что ждёт агентство: заявки без ответа и непрочитанные сообщения. Каждое — на своей вкладке,
// в «Все» — только то, чего нет на других (завершённые, отменённые)
export function bookingTabs(list, unread, today, t) {
  const messages = (rows) => rows.reduce((sum, b) => sum + (unread[b.id] || 0), 0);
  const [fresh, now, soon] = ["new", "now", "soon"].map((f) => filterBookings(list, f, today));
  const wait = { new: fresh.length, now: messages(now), soon: messages(soon), all: messages(list) - messages([...fresh, ...now, ...soon]) };
  return Object.entries(wait).map(([value, n]) => ({ value, label: n > 0 ? `${t(`ag.bk.${value}`)} · ${n}` : t(`ag.bk.${value}`) }));
}

// календарь выездов: по дням, с числом гостей за день
export function byDay(list) {
  const days = new Map();
  for (const b of list) days.set(b.date, [...(days.get(b.date) || []), b]);
  return [...days].map(([date, items]) => ({ date, items, guests: items.reduce((n, b) => n + b.guests, 0) }));
}

// поездки гида: день → гости; многодневная занимает каждый свой день
export function guestsByDay(list) {
  const days = {};
  for (const b of list) {
    for (let at = Date.parse(b.date), end = Date.parse(lastDay(b)); at <= end; at += DAY_MS) {
      const key = new Date(at).toISOString().slice(0, 10);
      days[key] = (days[key] || 0) + b.guests;
    }
  }
  return days;
}

// сколько гостей уже подтверждено на тот же выезд (тур, день, время) и сколько помещается; без размера группы — null
// на один выезд может идти несколько гидов, у каждого своя группа — так же считает booking_guard в базе
export function tripSeats(list, booking) {
  const max = groupLimit(booking.tour?.group_size);
  if (!max) return null;
  const same = (b) => b.status === "confirmed" && b.tour_id === booking.tour_id && b.date === booking.date && b.start_time === booking.start_time;
  const going = list.filter(same);
  const groups = new Set(going.map((b) => b.guide_id)).size || 1;
  return { n: going.reduce((sum, b) => sum + b.guests, 0), max: max * groups };
}

// сколько заявка ждёт ответа и через сколько сгорит (сутки — expire_stale_bookings в базе), в часах
const HOUR_MS = 60 * 60 * 1000;
export function waitOf(booking, now = Date.now()) {
  if (booking.status !== "pending" || !booking.agency_id) return null;
  const waited = Math.floor((now - Date.parse(booking.created_at)) / HOUR_MS);
  return waited < 1 ? null : { h: waited, left: Math.max(1, 24 - waited) };
}

export const emptyKey = (filter, total) =>
  ({ new: total > 0 ? "ag.bk.emptyNew" : "ag.bk.empty", now: "ag.bk.emptyNow", soon: "ag.bk.emptySoon" })[filter] || "ag.bk.empty";
