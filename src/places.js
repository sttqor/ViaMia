// Места на карте по городам. Ош — файл в приложении; остальные — из базы (city_places), на устройстве лежит
// последняя версия: без сети показываем её, новую качаем, только когда у города сменился places_version.
import { useCallback, useEffect, useMemo, useState } from "react";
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
  if (!Array.isArray(fresh?.list)) throw new Error("no places");
  memory.set(id, fresh);
  try {
    localStorage.setItem(keyOf(id), JSON.stringify(fresh));
  } catch {
    /* хранилище полно — живём с копией в памяти */
  }
}

const placesOf = (id) => (id === HOME_CITY ? OSH : stored(id)?.list || NONE);
// в каком из городов лежит место; списки должны быть уже загружены через usePlaces
export const cityOfPlace = (cities, placeId) => cities.find((c) => placesOf(c.id).some((p) => p.id === placeId))?.id;

// места сразу всех переданных городов
export const usePlaces = (cities) => usePlacesState(cities).list;

// то же и что с загрузкой: loading / failed — места ещё ни разу не скачаны, «ничего нет» говорить рано; retry() — ещё раз
export function usePlacesState(cities) {
  const key = cities.map((c) => `${c.id}:${c.version}`).join();
  const [loaded, setLoaded] = useState(0);
  const [failedKey, setFailedKey] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let off = false;
    const refresh = () => {
      for (const part of key.split(",")) {
        const [id, version] = part.split(":");
        if (!id || id === HOME_CITY || String(stored(id)?.version) === version) continue;
        load(id)
          .then(() => !off && setLoaded((n) => n + 1))
          .catch((err) => {
            console.warn("места города не загрузились", id, err); // повторим при возврате в приложение
            if (!off) setFailedKey(key);
          });
      }
    };
    refresh();
    const stop = onResume(refresh);
    return () => {
      off = true;
      stop();
    };
  }, [key, attempt]);
  const { list, missing } = useMemo(() => {
    const ids = key.split(",").map((part) => part.split(":")[0]);
    const lists = ids.map(placesOf);
    return { list: lists.length === 1 ? lists[0] : lists.flat(), missing: ids.some((id) => id && id !== HOME_CITY && !stored(id)) };
    // loaded — список докачался
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, loaded]);
  const retry = useCallback(() => {
    setFailedKey(null);
    setAttempt((n) => n + 1);
  }, []);
  return { list, loading: missing && failedKey !== key, failed: missing && failedKey === key, retry };
}
