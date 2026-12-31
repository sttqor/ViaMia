// Деньги и время брони одним взглядом: сколько сейчас, сколько потом, до когда отменить; событие для календаря. Общее для сайта и телефона.
import { durationMinutes } from "../i18n.js";

export const TZ = "Asia/Bishkek"; // UTC+6 круглый год
const HOUR = 3600e3;
const DAY = 24 * HOUR;
const DEFAULT_EVENT_MIN = 120; // длительность не разобрали

const startOf = (date, time) => new Date(`${date}T${time || "00:00"}:00+06:00`).getTime();

// «14 января, 09:00» — не позже чем за сутки до начала; времени начала нет — словами; сутки уже не остались — null
function cancelText(date, startTime, { t, fmtWhen }, now) {
  const until = startOf(date, startTime) - DAY;
  if (until <= now) return null;
  return startTime ? t("pay.until", { when: fmtWhen(new Date(until), { timeZone: TZ, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) }) : t("pay.cancel24");
}

/** Строки перед кнопкой заявки: [подпись, значение]. fee — плата за бронь в USD, null — оплаты картой нет. */
export function payRows({ total, fee, date, startTime, freeCancel }, settings, now = Date.now()) {
  const { t, money } = settings;
  const cancel = fee || freeCancel ? cancelText(date, startTime, settings, now) : null;
  return [
    [t("pay.now"), t("pay.nothing")],
    fee && [t("pay.fee"), `≈ ${money(fee)}`],
    [t("pay.onSite"), total == null ? t("price.request") : money(total)],
    cancel ? [t("pay.cancel"), cancel] : fee && [t("pay.cancel"), t("pay.late")],
  ].filter(Boolean);
}

const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
function eventOf(booking, meetAt) {
  if (!meetAt && !booking.startTime) return null;
  const from = meetAt ? new Date(meetAt).getTime() : startOf(booking.date, booking.startTime);
  return { from, to: from + (durationMinutes(booking.exp.duration) || DEFAULT_EVENT_MIN) * 60e3 };
}

/** Файл .ics с напоминанием за 2 часа; времени встречи не знаем — null. */
export function icsText(booking, exp, meetAt, now = Date.now()) {
  const at = eventOf(booking, meetAt);
  if (!at) return null;
  const esc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ViaMia//trip//RU", "BEGIN:VEVENT",
    `UID:${booking.code}@viamia`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(at.from)}`, `DTEND:${stamp(at.to)}`,
    `SUMMARY:${esc(exp.title)}`, `LOCATION:${esc(exp.meeting || exp.place)}`,
    ...(exp.lat != null && exp.lng != null ? [`GEO:${exp.lat};${exp.lng}`] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT2H", `DESCRIPTION:${esc(exp.title)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}

/** То же ссылкой на Google Календарь — для телефона: файл .ics Android через «поделиться» в календарь не кладёт. Код брони в ссылку не пишем. */
export function calendarUrl(booking, exp, meetAt) {
  const at = eventOf(booking, meetAt);
  if (!at) return null;
  const q = { action: "TEMPLATE", text: exp.title, dates: `${stamp(at.from)}/${stamp(at.to)}`, location: exp.meeting || exp.place || "" };
  return `https://calendar.google.com/calendar/render?${Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
}
