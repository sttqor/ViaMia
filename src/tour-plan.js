// @ts-check
import { durationMinutes } from "./i18n.js";

// Программа тура по дням — общее для сайта и телефона.
// В базе программа — плоский список { time, title }. Строка без времени «День 2 — Базар» начинает новый день.
const DAY = /^((?:день|day|күн|кун|kun|gün|tag|jour|día|dia)\s*\d{1,2}|\d{1,2}\s*[-–]?\s*(?:день|күн|кун|kun|gün|day))(?!\d)\s*[:.,—–-]*\s*(.*)$/i;
const DAY_MIN = 24 * 60;

// → [{ label: "День 2" | "", title: "Базар", items: [{ time, title }] }]
/** @param {import("./types").PlanItem[] | null | undefined} itinerary @returns {import("./types").PlanDay[]} */
export function planDays(itinerary) {
  return (itinerary || []).reduce((/** @type {import("./types").PlanDay[]} */ days, p) => {
    const m = p.time ? null : DAY.exec(p.title || "");
    if (m) return [...days, { label: m[1], title: m[2], items: [] }];
    const last = days.at(-1) || { label: "", title: "", items: [] };
    return [...days.slice(0, -1), { ...last, items: [...last.items, p] }];
  }, []);
}

/** @param {import("./types").PlanItem[] | null | undefined} itinerary */
export const dayCount = (itinerary) => planDays(itinerary).filter((d) => d.label).length;

// длительность тура: агентство расписало 3 дня — это «3 дня», даже если часов в карточке указано меньше
/** @param {Pick<import("./types").Tour, "duration" | "itinerary">} tour @returns {number} */
export function tourLength(tour) {
  const days = dayCount(tour.itinerary);
  const mins = durationMinutes(tour.duration);
  return days > 1 ? Math.max(mins, days * DAY_MIN) : mins;
}
