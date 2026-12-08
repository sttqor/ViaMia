// общее для кабинета агентства и кабинета гида
const TZ = "Asia/Bishkek"; // время встречи — всегда по Ошу, не по телефону
export const todayOsh = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
export const timeOsh = (iso) =>
  iso ? new Intl.DateTimeFormat("ru", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "";

export function contactHref(c) {
  const v = (c || "").trim();
  if (/^@\w{5,32}$/.test(v)) return `https://t.me/${v.slice(1)}`; // только чистый ник, без хвостов «/../»
  if (/@/.test(v)) return `mailto:${v}`;
  if (/^\+?[\d\s()-]{7,}$/.test(v)) return `tel:${v.replace(/[^\d+]/g, "")}`;
  return null;
}
