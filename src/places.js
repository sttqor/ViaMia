// Места на карте по городам. Ош — файл в приложении; остальные — из базы (city_places), на устройстве лежит
// последняя версия: без сети показываем её, новую качаем, только когда у города сменился places_version.
import { useEffect, useMemo, useState } from "react";
import OSH from "./places-osm.json";
import { fetchCityPlaces } from "./api";
import { onResume } from "./supabase";
import { HOME_CITY } from "./cities";

const NONE = [];
const memory = new Map(); // id города → { version, list }
const keyOf = (id) => `osh-places-${id}`;

function stored(id) {
  if (!memory.has(id)) {
    try {
      const hit = JSON.parse(localStorage.getItem(keyOf(id)) || "null");
      if (Array.isArray(hit?.list)) memory.set(id, hit);
    } catch {
      /* битый кэш — скачаем заново */
    }
  }
  return memory.get(id);
}

async function load(id) {
  const fresh = await fetchCityPlaces(id);
  if (!Array.isArray(fresh?.list)) return;
  memory.set(id, fresh);
  try {
    localStorage.setItem(keyOf(id), JSON.stringify(fresh));
  } catch {
    /* хранилище полно — живём с копией в памяти */
  }
}

// места сразу всех переданных городов
export function usePlaces(cities) {
  const key = cities.map((c) => `${c.id}:${c.version}`).join();
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    let off = false;
    const refresh = () => {
      for (const part of key.split(",")) {
        const [id, version] = part.split(":");
        if (!id || id === HOME_CITY || String(stored(id)?.version) === version) continue;
        load(id)
          .then(() => !off && setLoaded((n) => n + 1))
          .catch((err) => console.warn("места города не загрузились", id, err)); // повторим при возврате в приложение
      }
    };
    refresh();
    const stop = onResume(refresh);
    return () => {
      off = true;
      stop();
    };
  }, [key]);
  return useMemo(() => {
    const lists = key.split(",").map((part) => part.split(":")[0]).map((id) => (id === HOME_CITY ? OSH : stored(id)?.list || NONE));
    return lists.length === 1 ? lists[0] : lists.flat();
    // loaded — список докачался
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, loaded]);
}
