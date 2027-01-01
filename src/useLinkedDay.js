// День по ссылке /d/id,id (dayUrl в place-card.js): его точки по порядку. Город дня включаем сами — ради него и пришли.
import { useEffect, useMemo, useRef } from "react";
import { cityOfPoint } from "./cities.js";
import { useContent } from "./content-context";
import { useSettings } from "./settings-context";

export function useLinkedDay(ids) {
  const { byId, toursStatus, city, cities } = useContent();
  const { cityId, setCity, setTravelMode } = useSettings();
  // туры агентств приходят из базы: пока грузятся, неполный день не показываем
  const day = useMemo(() => {
    const found = ids.map(byId).filter(Boolean);
    return found.length === ids.length || toursStatus !== "loading" ? found : [];
  }, [ids, byId, toursStatus]);
  const done = useRef(null);
  useEffect(() => {
    if (!day.length || done.current === ids) return;
    const there = cityOfPoint(cities, city, day[0]);
    // сначала город, режим — следующим кругом: первый выбор города — не переход
    if (cityId === null || there !== city.id) return setCity(there);
    done.current = ids;
    setTravelMode("self");
  }, [ids, day, cities, city, cityId, setCity, setTravelMode]);
  return day;
}
