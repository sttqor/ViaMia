import { useEffect, useState } from "react";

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

// q — уже trim + lowercase
export function placeMatches(p, q, catLabel) {
  if (!q) return true;
  if (`${p.name} ${p.name_en || ""} ${catLabel}`.toLowerCase().includes(q)) return true;
  // «каф» → кафе; «кафешки» → кафе (длинное слово начинается с синонима)
  return (CAT_WORDS[p.cat] || []).some((w) => w.startsWith(q) || (q.length > 3 && q.startsWith(w.slice(0, Math.max(4, w.length - 1)))));
}

const OSH_BBOX = [72.7, 40.45, 72.9, 40.6];

// улицы и адреса в рамке города [запад, юг, восток, север]; пустой массив при ошибке сети — поиск по местам работает и так
export async function searchStreets(q, signal, bbox = OSH_BBOX) {
  if (q.trim().length < 3) return [];
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q.trim())}&bbox=${bbox.join()}&limit=6`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const { features = [] } = await res.json();
    const seen = new Set();
    return features
      .map((f) => {
        const pr = f.properties || {};
        const [lng, lat] = f.geometry?.coordinates || [];
        const name = pr.name || [pr.street, pr.housenumber].filter(Boolean).join(" ");
        return { id: `st-${pr.osm_type}${pr.osm_id}`, name, sub: pr.district || pr.city || "", lng, lat };
      })
      .filter((s) => s.name && s.lng != null && !seen.has(s.name) && seen.add(s.name));
  } catch {
    return [];
  }
}

// улицы под запросом с задержкой 350 мс; старый ответ на другой запрос не показываем
export function useStreets(q, bbox) {
  const [res, setRes] = useState({ q: "", list: [] });
  useEffect(() => {
    if (q.trim().length < 3) return;
    const ac = new AbortController();
    const id = setTimeout(() => searchStreets(q, ac.signal, bbox).then((list) => !ac.signal.aborted && setRes({ q, list })), 350);
    return () => (clearTimeout(id), ac.abort());
  }, [q, bbox]);
  return res.q === q ? res.list : [];
}
