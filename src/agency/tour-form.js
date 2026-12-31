import { CITIES, HOME_CITY, cityName, regionsOf } from "../cities.js";
import { groupLimit } from "../group-limit.js";
import { durationMinutes } from "../i18n.js";

// Форма тура агентства ↔ строка таблицы tours. Общая для веба (TourEditor.jsx) и телефона (mobile/src/app/agency/tour/[id].js).

export const MAX_PHOTOS = 8;
export const LANGS = ["RU", "EN", "KY", "UZ", "KK", "TR", "DE", "FR", "ZH"];
const lines = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);

// программа: строка «10:00 — Сулайман-Тоо» ↔ { time, title }
const planToText = (it) => (it || []).map((p) => (p.time ? `${p.time} — ${p.title}` : p.title)).join("\n");
function textToPlan(text) {
  return lines(text)
    .slice(0, 30)
    .map((l) => {
      const m = /^(\d{1,2})[:.](\d{2})\s*[—–-]?\s*(.+)$/.exec(l);
      return m ? { time: `${m[1].padStart(2, "0")}:${m[2]}`, title: m[3].trim().slice(0, 120) } : { time: "", title: l.slice(0, 120) };
    });
}

// путь тура: точки по порядку нажатия, первая — старт. Старт — только город, куда агентствам уже можно (не «Алай» и не закрытый)
export const MAX_PATH = 8; // столько же в базе (path_ok)
export const canStart = (c) => c.kind === "city" && c.status !== "off";
export const badPath = (f, cities) => f.regions.length > MAX_PATH || !cities.some((c) => c.id === f.regions[0] && canStart(c));
export function togglePlace(f, id, cities) {
  const regions = f.regions.includes(id) ? f.regions.filter((x) => x !== id) : [...f.regions, id].slice(0, MAX_PATH);
  const start = cities.find((c) => c.id === regions[0]);
  // точку встречи ещё не ставили — карта переезжает в город старта
  return { ...f, regions, ...(start && !f.pointSet && { lat: start.lat, lng: start.lng }) };
}

// home — город агентства: с него начинается новый тур
export function fromRow(r, home = HOME_CITY) {
  const city = CITIES.find((c) => c.id === home) || CITIES[0];
  return {
    title: r?.title || "",
    regions: r ? regionsOf(r) : [city.id],
    category: r?.category || "tours",
    type: r?.type || "",
    place: r?.place || "",
    hours: r?.duration ? String(Math.round((durationMinutes(r.duration) / 60) * 100) / 100) : "",
    price: r?.price == null ? "" : String(r.price),
    langs: r?.langs ? r.langs.split(/\s*·\s*/).filter(Boolean) : ["RU"],
    group_size: r?.group_size || "",
    meeting: r?.meeting || "",
    description: r?.description || "",
    highlights: (r?.highlights || []).join("\n"),
    includes: (r?.includes || []).join("\n"),
    plan: planToText(r?.itinerary),
    images: r?.images || [],
    lat: r?.lat ?? city.lat,
    lng: r?.lng ?? city.lng,
    pointSet: Boolean(r),
    free_cancel: r?.free_cancel ?? true,
    source_url: r?.source_url || "",
  };
}

export function toRow(f, status) {
  const mins = Math.round(parseFloat(String(f.hours).replace(",", ".")) * 60);
  return {
    title: f.title.trim(),
    regions: f.regions,
    category: f.category,
    type: f.type.trim() || "—",
    place: f.place.trim() || cityName(CITIES, f.regions[0], "ru"),
    duration: Number.isFinite(mins) && mins > 0 ? String(mins) : "60",
    price: f.price.trim() === "" ? null : Math.max(0, Number(String(f.price).replace(",", "."))),
    langs: f.langs.join(" · ") || null,
    group_size: f.group_size.trim() || null,
    meeting: f.meeting.trim() || null,
    description: f.description.trim() || null,
    highlights: lines(f.highlights),
    includes: lines(f.includes),
    itinerary: textToPlan(f.plan),
    images: f.images,
    lat: f.lat,
    lng: f.lng,
    free_cancel: f.free_cancel,
    // «www.agency.kg» без https — дописываем, иначе ссылку у тура не показать (safeHttp)
    source_url: f.source_url.trim() ? f.source_url.trim().replace(/^(?!https?:\/\/)/i, "https://") : null,
    status,
  };
}

// цена введена, но не число («abc») — иначе тихо сохранится без цены. Пусто можно только в черновике (checklist и tours_price_required в базе)
export const badPrice = (f) => String(f.price).trim() !== "" && !Number.isFinite(Number(String(f.price).replace(",", ".")));

// Что должно быть в туре, чтобы турист понял, за что платит и куда идти.
// Без этого тур не уходит на проверку (черновик сохранить можно всегда).
export function checklist(f, cities) {
  const hours = parseFloat(String(f.hours).replace(",", "."));
  return [
    ["photos", f.images.length >= 3],
    ["title", f.title.trim().length >= 8],
    ["type", f.type.trim().length >= 3 && f.place.trim().length >= 2],
    ["path", !badPath(f, cities)],
    ["duration", hours > 0 && hours <= 24 * 14],
    ["price", Number(String(f.price).replace(",", ".")) > 0],
    ["langs", f.langs.length > 0],
    ["group", groupLimit(f.group_size) > 0], // без числа база не посчитает места (group_full)
    ["description", f.description.trim().length >= 120],
    ["highlights", lines(f.highlights).length >= 3],
    ["includes", lines(f.includes).length >= 1],
    ["meeting", f.meeting.trim().length >= 10 && f.pointSet],
  ];
}
