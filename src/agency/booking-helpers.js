// общее для кабинета агентства и кабинета гида
const TZ = "Asia/Bishkek"; // время встречи — всегда по Ошу, не по телефону
export const todayOsh = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
export const timeOsh = (iso) =>
  iso ? new Intl.DateTimeFormat("ru", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "";

// заявка без ответа сгорает через сутки (expire_bookings в базе): сколько часов осталось, не меньше 1
const LIFE_MS = 24 * 3600e3;
export const hoursLeft = (createdAt, now = Date.now()) => Math.max(1, Math.floor((Date.parse(createdAt) + LIFE_MS - now) / 3600e3));

// поиск по заявкам: имя, тур, код, контакт
export function matchBooking(b, query) {
  const q = query.trim().toLowerCase();
  return !q || [b.name, b.tour?.title, b.code, b.contact].some((v) => String(v || "").toLowerCase().includes(q));
}

export function contactHref(c) {
  const v = (c || "").trim();
  if (/^@\w{5,32}$/.test(v)) return `https://t.me/${v.slice(1)}`; // только чистый ник, без хвостов «/../»
  if (/@/.test(v)) return `mailto:${v}`;
  if (/^\+?[\d\s()-]{7,}$/.test(v)) return `tel:${v.replace(/[^\d+]/g, "")}`;
  return null;
}
