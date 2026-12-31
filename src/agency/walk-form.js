import { WALK_TEXTS } from "../walks.js";
import { regionsOf } from "../cities.js";
import { durationMinutes } from "../i18n.js";

// Форма прогулки ↔ строка таблицы walks. Проверки повторяют walk_ok в базе (supabase/migrations/20270101120000_walks.sql).
const LIST = "highlights"; // по одному пункту в строке
const lines = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const textsOf = (w) => Object.fromEntries(WALK_TEXTS.map((k) => [k, k === LIST ? (w?.[k] || []).join("\n") : w?.[k] || ""]));
const clean = (f) => Object.fromEntries(WALK_TEXTS.map((k) => [k, k === LIST ? lines(f[k]) : f[k].trim()]));

export const fromWalk = (w, city) => ({
  city: w ? regionsOf(w)[0] : city.id,
  category: w?.category || "tours",
  hours: w ? String(Math.round((durationMinutes(w.duration) / 60) * 100) / 100) : "",
  image: w?.image || "",
  lat: w?.lat ?? city.lat,
  lng: w?.lng ?? city.lng,
  pointSet: Boolean(w),
  ru: textsOf(w),
  en: textsOf(w?.en),
});

const minutes = (f) => Math.round(Number(String(f.hours).replace(",", ".")) * 60);

// старое (w) не теряем: средний чек, остальной путь, исходную подпись длительности
export function toWalk(f, w) {
  const path = w ? regionsOf(w) : [];
  return {
    ...w,
    category: f.category,
    regions: path[0] === f.city ? path : [f.city],
    duration: w && durationMinutes(w.duration) === minutes(f) ? w.duration : minutes(f),
    image: f.image.trim(),
    lat: f.lat,
    lng: f.lng,
    ...clean(f.ru),
    en: clean(f.en),
  };
}

// всё заполнено на двух языках, фото свободное и подписано (автор и лицензия — условие Wikimedia)
export const walkReady = (f) =>
  f.pointSet && minutes(f) > 0 && f.image.trim().startsWith("https://upload.wikimedia.org/") &&
  [f.ru, f.en].every((x) => WALK_TEXTS.every((k) => x[k].trim())) &&
  lines(f.ru.highlights).some((l) => /фото[^:]*: *\S/i.test(l)) && lines(f.en.highlights).some((l) => /photo[^:]*: *\S/i.test(l));

// «Osh by night» → self-osh-by-night-k3f1; хвост — чтобы не совпасть с уже имеющейся
export const walkId = (title, tail = Date.now().toString(36).slice(-4)) =>
  `self-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "walk"}-${tail}`;
