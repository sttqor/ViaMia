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

// гиды в карточке заявки: свободные сверху, у занятых — почему (slots — useBookingGuides.js)
const WHY = { off: "ag.g.dayOff", busy: "ag.g.busy" };
const NO_LIMIT = 90; // у тура без размера группы база считает от 99 мест — число не показываем
export const guideOptions = (guides, slots, booking, { t, plural }) =>
  guides
    .map((g) => {
      const s = slots?.[g.id];
      const note = s && (s.why ? t(WHY[s.why]) : s.seats < NO_LIMIT && plural("pl.seats", s.seats));
      return { value: g.id, label: note ? `${g.name} · ${note}` : g.name, off: Boolean(s) && s.seats < booking.guests && g.id !== booking.guide_id };
    })
    .sort((a, b) => a.off - b.off);

// выходные гида: нажал день — поставил или снял; прошедшие не храним
export const toggleDay = (days, key) => (days.includes(key) ? days.filter((x) => x !== key) : [...days, key].sort());
export const futureDays = (days, today) => days.filter((x) => x >= today);
// подпись под днём: есть поездка — сколько гостей (она остаётся и в выходной), иначе «выходной»
export const guideDayNote = (key, daysOff, trips, { t, plural }) => {
  const off = daysOff.includes(key);
  if (trips[key]) return { text: plural("pl.guests", trips[key]), off };
  return off ? { text: t("ag.g.dayOff"), off } : null;
};

// подпись статуса в журнале модерации
const KINDS = { agencies: "agency", tours: "tour", booking_requests: "bk" };
export const logStatusKey = (entity, status) =>
  status === "paused" || status === "resumed" ? `adm.log.${status}` : `ag.${KINDS[entity]}.${status}`;
