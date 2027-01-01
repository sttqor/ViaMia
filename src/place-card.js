// Карточка места на карте — общая логика сайта и телефона: часы работы, телефоны, instagram, ссылка «поделиться», сортировка «рядом».
// Пустых полей не выдумываем: чего нет в OpenStreetMap, того нет и в карточке.
import { fallbackOf, formatWhen } from "./i18n.js";
import { distanceM, walkMinutes } from "./twogis.js";
import { travel } from "./day-plan.js";

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const DAY = 1440;
export const SITE = "https://osh-explorer2.vercel.app";

// имя без кавычек и с большой буквы: в OSM пишут «чайхана "Хан"»
export function placeName(p, lang) {
  const name = ((fallbackOf(lang) === "ru" ? p.name : p.name_en || p.name) || "").replace(/["«»“”„]/g, "").trim();
  return name && name[0].toUpperCase() + name.slice(1);
}
// как далеко и сколько идти или ехать; где человек — не знаем, тогда от центра города (у области центра нет)
const WALK_M = 5000;
export function distText(p, me, city, t) {
  if (!me && city.zoom < 11) return null;
  const from = me || [city.lng, city.lat];
  const m = distanceM(from, [p.lng, p.lat]);
  const d = m < 1000 ? t("map.m", { n: Math.max(10, Math.round(m / 10) * 10) }) : t("map.km", { n: (m / 1000).toFixed(m < 10000 ? 1 : 0) });
  if (!me) return t("map.fromCenter", { d });
  const way = m <= WALK_M ? t("map.walk", { n: walkMinutes(m) }) : t("map.drive", { n: Math.round(travel({ lng: from[0], lat: from[1] }, p).min / 5) * 5 });
  return `${d} · ${way}`;
}

/** Автор фото стоит последней строкой «что посмотреть» — на экране тура это отдельная мелкая подпись. */
export function splitCredit(raw, lines = []) {
  const last = /^фото[^:]*:/i.test(raw.highlights?.at(-1) || "") && lines.length === raw.highlights.length;
  return last ? { points: lines.slice(0, -1), credit: lines.at(-1) } : { points: lines, credit: null };
}

/** Туры на карте: в «Избранном» — только сохранённые, в категориях мест — никаких. */
export const tourInCat = (tour, cat, saved) => cat === "all" || cat === "tours" || (cat === "saved" && saved.has(tour.id));

/** Сохранённые туры строками для списка «Избранное» под картой: выглядят как места. */
export const savedTourRows = (tours, saved, loc) =>
  tours.filter((x) => saved.has(x.id) && x.lat != null && x.lng != null).map((tour) => {
    const { title, place } = loc(tour);
    return { id: tour.id, tour, cat: "tours", img: tour.image, lng: tour.lng, lat: tour.lat, name: title, name_en: title, addr: place };
  });

const SAVED_PREFIX = "place:"; // места лежат в том же «избранном», что и туры
export const savedPlaceId = (p) => SAVED_PREFIX + p.id;
export const savedPlaces = (saved, places) => places.filter((p) => saved.has(savedPlaceId(p)));
// быстрые кнопки карты: группа → категории меток; оформление групп — MAP_GROUPS в mapStyle.js
export const CAT_GROUPS = {
  see: ["sight", "museum", "mosque", "park"],
  eat: ["cafe", "food", "market"],
  need: ["atm", "pharmacy", "hospital"],
};
export function inCat(p, cat, saved) {
  if (cat === "all") return true;
  if (cat === "saved") return saved.has(savedPlaceId(p));
  return CAT_GROUPS[cat]?.includes(p.cat) ?? p.cat === cat;
}
export const savedPlaceCount = (saved) => [...saved].filter((id) => String(id).startsWith(SAVED_PREFIX)).length;
// «отметиться»: места, где человек был, — в том же списке, поэтому едут в аккаунт вместе с избранным
const BEEN_PREFIX = "been:";
const BEEN_M = 200; // дальше от места отметиться нельзя (с запасом на неточный gps)
export const beenId = (p) => BEEN_PREFIX + p.id;
export const canCheckIn = (place, me) => distanceM(me, [place.lng, place.lat]) <= BEEN_M;
export const placeUrl = (p) => `${SITE}/?place=${encodeURIComponent(p.id)}`;
// ссылка на тур: язык в адресе — для превью в мессенджере (страницы делает scripts/tour-pages.mjs), приложение откроется на языке человека
export const tourUrl = (id, lang) => `${SITE}/${lang === "ru" ? "" : `${lang}/`}t/${encodeURIComponent(id)}`;
export function tourFromPath(path) {
  const id = /^\/(?:[a-z]{2}\/)?t\/([\w-]+)\/?$/.exec(path)?.[1];
  return id || null;
}
// ссылка на день: точки маршрута по порядку
const MAX_DAY = 20;
export const dayUrl = (ids) => `${SITE}/d/${ids.slice(0, MAX_DAY).map(encodeURIComponent).join(",")}`;
export function dayFromPath(path) {
  const ids = /^\/d\/([\w,-]+)\/?$/.exec(path.replace(/%2c/gi, ","))?.[1].split(",").filter(Boolean); // запятую мессенджер может закодировать
  return ids?.length ? [...new Set(ids)].slice(0, MAX_DAY) : null;
}
// адрес сайта → экран приложения на телефоне; чужой или незнакомый — null
export function appPath(url) {
  if (!url.startsWith(`${SITE}/`)) return null;
  const path = url.slice(SITE.length).split(/[?#]/)[0];
  const day = dayFromPath(path);
  if (day) return `/route?day=${day.join(",")}`;
  const tour = tourFromPath(path);
  return tour && `/tour/${tour}`;
}

function dayList(str) {
  const out = [];
  for (const part of str.split(",")) {
    const [a, b = a] = part.split("-").map((d) => DAYS.indexOf(d));
    if (a < 0 || b < 0) return null;
    for (let d = a; ; d = (d + 1) % 7) {
      out.push(d);
      if (d === b) break;
    }
  }
  return out;
}

function timeList(str) {
  const out = [];
  for (const part of str.split(",")) {
    const m = /^\s*(\d{1,2}):(\d\d)-(\d{1,2}):(\d\d)\s*$/.exec(part);
    if (!m) return null;
    const [h1, m1, h2, m2] = m.slice(1).map(Number);
    if (h1 > 24 || h2 > 24 || m1 > 59 || m2 > 59) return null;
    const from = h1 * 60 + m1;
    const to = h2 * 60 + m2;
    out.push([from, to <= from ? to + DAY : to]); // 18:00-02:00 — до двух ночи следующего дня
  }
  return out.sort((a, b) => a[0] - b[0]);
}

// «Mo-Fr 09:00-18:00; Sa 10:00-15:00» → неделя [[540, 1080]], …] с понедельника; не разобрали — null
export function parseHours(hours) {
  if (!hours) return null;
  if (hours.trim() === "24/7") return DAYS.map(() => [[0, DAY]]);
  const week = DAYS.map(() => []);
  for (const rule of hours.split(";").map((r) => r.trim()).filter(Boolean)) {
    const m = /^((?:Mo|Tu|We|Th|Fr|Sa|Su)[A-Za-z,-]*)?\s*(.+)$/.exec(rule);
    const days = m && (m[1] ? dayList(m[1]) : [0, 1, 2, 3, 4, 5, 6]);
    const times = m && (/^(off|closed)$/.test(m[2]) ? [] : timeList(m[2]));
    if (!days || !times) return null;
    for (const d of days) week[d] = times;
  }
  return week;
}

const hoursText = (times) => times.map(([a, b]) => `${hhmm(a)}–${hhmm(b)}`).join(", ") || null;
const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

// время в Оше (UTC+6, без перевода часов), где бы ни был телефон
function oshNow(now) {
  const d = new Date(now + 6 * 3600e3);
  return { day: (d.getUTCDay() + 6) % 7, min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

// { always } | { open: true, time } | { open: false, time, day } (day — день недели открытия, если не сегодня) | null
export function openStatus(hours, now = Date.now()) {
  const week = parseHours(hours);
  if (!week || week.every((d) => d.length === 0)) return null;
  if (week.every((d) => d.length === 1 && d[0][0] === 0 && d[0][1] === DAY)) return { always: true, open: true };
  const { day, min } = oshNow(now);
  const late = week[(day + 6) % 7].find(([, to]) => to - DAY > min); // вчерашняя смена ещё идёт
  const cur = week[day].find(([from, to]) => from <= min && min < to);
  if (cur || late) return { open: true, time: hhmm(cur ? cur[1] : late[1]) };
  const today = week[day].find(([from]) => from > min);
  if (today) return { open: false, time: hhmm(today[0]) };
  for (let i = 1; i <= 7; i++) {
    const next = week[(day + i) % 7][0];
    if (next) return { open: false, time: hhmm(next[0]), day: (day + i) % 7 };
  }
  return null;
}

// открыто ли сегодня в min минут от полуночи и часы на сегодня; часов не знаем — null
export function openAt(hours, min, now = Date.now()) {
  const week = parseHours(hours);
  if (!week) return null;
  const today = week[oshNow(now).day];
  return { open: today.some(([a, b]) => a <= min && min < b), text: hoursText(today) };
}

export const weekday = (day, lang) =>
  formatWhen(new Date(Date.UTC(2024, 0, 1 + day)), lang, { weekday: "short", timeZone: "UTC" }); // 1.01.2024 — понедельник

export function statusText(st, t, lang) {
  if (st.always) return t("map.open.always");
  if (st.open) return t("map.open.until", { time: st.time });
  return t("map.open.closed", { time: st.day == null ? st.time : `${weekday(st.day, lang)} ${st.time}` });
}

// часы на неделю: подряд идущие одинаковые дни — одной строкой; text null — выходной
export function weekRows(hours, lang) {
  const week = parseHours(hours);
  if (!week) return [];
  const rows = [];
  week.forEach((times, d) => {
    const text = hoursText(times);
    const last = rows[rows.length - 1];
    if (last && last.text === text) last.to = d;
    else rows.push({ from: d, to: d, text });
  });
  return rows.map(({ from, to, text }) => ({ days: from === to ? weekday(from, lang) : `${weekday(from, lang)}–${weekday(to, lang)}`, text }));
}

export const phones = (p) => (p.phone || "").split(/[;,]/).map((x) => x.trim()).filter((x) => /^\+?[\d\s()-]{3,}$/.test(x));
export const telUrl = (phone) => `tel:${phone.replace(/[^\d+]/g, "")}`;
export const instaUrl = (p) => (/^[\w.]{1,30}$/.test(p.insta || "") ? `https://www.instagram.com/${p.insta}/` : null);

// удобства, отмеченные в OSM → ключи подписей
export const placeTags = (p) => ["wifi", "cards", "terrace", "takeaway"].filter((k) => p[k]).map((k) => `map.poi.${k}`);

// список «рядом»: ближайшие сверху, безымянные — в конце; в «всё» — только то, что интересно туристу.
// photos — где человек, не знаем: сначала главные места, они с фото
const DAILY = new Set(["atm", "pharmacy", "hospital", "hotel"]);
export function nearPlaces(places, cat, from, saved, photos) {
  return places
    .filter((p) => (cat === "all" ? !DAILY.has(p.cat) : inCat(p, cat, saved)))
    .map((p) => ({ p, m: distanceM(from, [p.lng, p.lat]) }))
    .sort((a, b) => (photos ? !photos[a.p.id] - !photos[b.p.id] : 0) || !a.p.name - !b.p.name || a.m - b.m)
    .slice(0, cat === "all" ? 60 : undefined)
    .map((x) => x.p);
}
