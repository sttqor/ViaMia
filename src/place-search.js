import { useEffect, useState } from "react";
import { nearestCity } from "./nearest-city.js";
import { openStatus, placeName } from "./place-card.js";
import { distanceM } from "./twogis.js";

// Поиск по карте: места из OSM (с синонимами категорий, чтобы «кафе» находило все кафе)
// и улицы/адреса города через Photon (геокодер на данных OSM, бесплатно, без ключа). Общий для сайта и телефона.

// слова, по которым находится вся категория; русский + английский + кыргызский
const CAT_WORDS = {
  cafe: ["кафе", "кофе", "кофейня", "cafe", "coffee", "кофекана"],
  food: ["кафе", "ресторан", "столовая", "еда", "поесть", "ашкана", "плов", "restaurant", "food", "eat", "тамак"],
  hotel: ["отель", "гостиница", "хостел", "жильё", "жилье", "ночлег", "hotel", "hostel", "мейманкана"],
  atm: ["банкомат", "банк", "деньги", "обмен", "atm", "bank", "cash", "акча"],
  pharmacy: ["аптека", "лекарство", "pharmacy", "дарыкана"],
  hospital: ["больница", "клиника", "врач", "hospital", "clinic", "doctor", "оорукана"],
  mosque: ["мечеть", "mosque", "мечит"],
  market: ["базар", "рынок", "market", "bazaar"],
  park: ["парк", "сквер", "park"],
  museum: ["музей", "museum"],
  sight: ["достопримечательность", "памятник", "sight", "monument", "эстелик"],
};

// «каф» → кафе; «кафешки» → кафе (длинное слово начинается с синонима)
const catMatches = (cat, q, catLabel) =>
  catLabel.toLowerCase().includes(q) || (CAT_WORDS[cat] || []).some((w) => w.startsWith(q) || (q.length > 3 && q.startsWith(w.slice(0, Math.max(4, w.length - 1)))));

// q — уже trim + lowercase
export const placeMatches = (p, q, catLabel) => !q || `${p.name} ${p.name_en || ""}`.toLowerCase().includes(q) || catMatches(p.cat, q, catLabel);

const MAX_HITS = 40;
const MAX_IDEAS = 10;
// Список под поиском: туры и места вместе — [{ tour | place, name, img }]. Сначала совпало имя, потом открытые, потом ближние.
// Ищут вид места («кафе») — имя не важно, важно где ближе. Пустой запрос — что посмотреть: туры и места с фото.
export function searchHits(q, { tours, places, from, lang, loc, t, photos, now }) {
  const byCat = Boolean(q) && Object.keys(CAT_WORDS).some((cat) => catMatches(cat, q, t(`map.cat.${cat}`)));
  const hits = [
    ...tours
      .map((tour) => ({ tour, e: loc(tour) }))
      .filter(({ tour, e }) => !q || `${e.title} ${e.place} ${tour.title} ${tour.place} ${tour.en?.title || ""}`.toLowerCase().includes(q))
      .map(({ tour, e }) => ({ tour, at: tour, name: e.title, img: tour.image })),
    ...places
      .filter((p) => (q ? placeMatches(p, q, t(`map.cat.${p.cat}`)) : photos[p.id]))
      .map((place) => ({ place, at: place, name: placeName(place, lang) || t("map.poi.noName"), img: photos[place.id]?.src })),
  ];
  const rank = (h) => (!q || byCat || h.name.toLowerCase().includes(q) ? 0 : 1);
  const closed = (h) => (q && h.place && openStatus(h.place.hours, now)?.open === false ? 1 : 0);
  return hits
    .map((h) => ({ ...h, rank: rank(h), closed: closed(h), m: distanceM(from, [h.at.lng, h.at.lat]) }))
    .sort((a, b) => a.rank - b.rank || a.closed - b.closed || a.m - b.m)
    .slice(0, q ? MAX_HITS : MAX_IDEAS);
}

// картинка в строку: с Commons берём маленькую
export const thumb = (src) => src?.replace(/(upload\.wikimedia\.org\/.*\/)\d+px-/, "$1120px-");

const MAX_STREETS = 6;
const boxOf = (c) => c.bbox || [c.lng - 0.3, c.lat - 0.2, c.lng + 0.3, c.lat + 0.2];

// улицы и адреса выбранного города; null — сеть не ответила (это не «улиц нет»), поиск по местам работает и так.
// Рамка области задевает соседей, поэтому точку проверяем ещё и по границе. cities — все города, и закрытые
export async function searchStreets(q, signal, city, cities) {
  if (q.trim().length < 3) return [];
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q.trim())}&bbox=${boxOf(city).join()}&limit=20`;
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const { features = [] } = await res.json();
    const seen = new Set();
    return features
      .map((f) => {
        const pr = f.properties || {};
        const [lng, lat] = f.geometry?.coordinates || [];
        const name = pr.name || [pr.street, pr.housenumber].filter(Boolean).join(" ");
        const here = lng != null && (pr.countrycode || "KG") === "KG" && (!city.bbox || nearestCity(cities, [lng, lat]).id === city.id);
        return { here, id: `st-${pr.osm_type}${pr.osm_id}`, name, sub: pr.district || pr.city || "", lng, lat };
      })
      .filter((s) => s.name && s.here && !seen.has(s.name) && seen.add(s.name))
      .slice(0, MAX_STREETS);
  } catch {
    return null;
  }
}

// улицы под запросом с задержкой 350 мс; старый ответ на другой запрос не показываем. streetsOff — спросить не удалось, streetsNone — ответ пришёл, улиц нет
export function useStreets(q, city, cities) {
  const [res, setRes] = useState({ q: "", list: [] });
  useEffect(() => {
    if (q.trim().length < 3) return;
    const ac = new AbortController();
    const id = setTimeout(() => searchStreets(q, ac.signal, city, cities).then((list) => !ac.signal.aborted && setRes({ q, list })), 350);
    return () => (clearTimeout(id), ac.abort());
  }, [q, city, cities]);
  const list = res.q === q && q ? res.list : [];
  return { streets: list || [], streetsOff: !list, streetsNone: Boolean(q) && res.q === q && list?.length === 0 };
}
