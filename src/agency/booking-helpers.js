// общее для кабинета агентства и кабинета гида
const TZ = "Asia/Bishkek"; // время встречи — всегда по Ошу, не по телефону
export const dayOsh = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
export const todayOsh = () => dayOsh(Date.now());
export const timeOsh = (iso) =>
  iso ? new Intl.DateTimeFormat("ru", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "";

export function contactHref(c) {
  const v = (c || "").trim();
  if (/^@\w{5,32}$/.test(v)) return `https://t.me/${v.slice(1)}`; // только чистый ник, без хвостов «/../»
  if (/@/.test(v)) return `mailto:${v}`;
  if (/^\+?[\d\s()-]{7,}$/.test(v)) return `tel:${v.replace(/[^\d+]/g, "")}`;
  return null;
}

// ошибка базы → ключ словаря; имена ошибок — supabase/migrations/20261231*.sql
const DB_ERRORS = {
  guide_busy: "ag.bk.guideBusy",
  guide_required: "ag.bk.guideRequired",
  group_full: "ag.bk.groupFull",
  guide_has_trips: "ag.g.hasTrips",
  "bad status change": "ag.bk.changed",
  tour_incomplete: "ag.t.incomplete",
  tour_paused: "ag.paused.tour",
};
export const errorKey = (err, fallback = "ag.saveError") =>
  Object.entries(DB_ERRORS).find(([name]) => err?.message?.includes(name))?.[1] || fallback;

// подпись статуса в журнале модерации
const KINDS = { agencies: "agency", tours: "tour", booking_requests: "bk" };
export const logStatusKey = (entity, status) =>
  status === "paused" || status === "resumed" ? `adm.log.${status}` : `ag.${KINDS[entity]}.${status}`;
