import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ContentContext } from "./content-context";
import { fetchContent } from "./api";
import { onResume } from "./supabase";
import { SELF_TOURS } from "./selfTours";
import { mergeWalks } from "./walks";
import { CITIES, cityName, currentCity, inCity, openCities } from "./cities";
import { useSettings } from "./settings-context";

// Откуда берутся туры:
// 1) сразу — из кэша прошлой загрузки; первый запуск — без туров агентств («Скоро»);
// 2) затем — свежие из Supabase, и снова при возврате в приложение. База недоступна — остаётся шаг 1;
//    ответила «туров нет» — показываем, что их нет.
const CACHE_KEY = "osh-guide-content-v1";
const RESUME_MS = 60 * 1000; // чаще при возврате не перечитываем
const DEFAULT_CONFIG = { minVersion: null, nearbyOn: true };

function loadInitial() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (Array.isArray(cached?.tours)) return { tours: cached.tours, config: cached.config || DEFAULT_CONFIG, cities: cached.cities || CITIES, walks: cached.walks || [], source: "cache" };
  } catch {
    /* кэша нет */
  }
  // туры из data.js не показываем: в базе они скрыты, при первом открытии мелькали бы
  return { tours: [], config: DEFAULT_CONFIG, cities: CITIES, walks: [], source: "local" };
}

export function ContentProvider({ children }) {
  const [content, setContent] = useState(loadInitial);
  const { cityId, lang } = useSettings();
  const [load, setLoad] = useState("loading"); // "loading" | "error" | "ready" — ответ базы на первый запрос
  const last = useRef({ at: 0, json: "" });

  const refresh = useCallback(() => {
    last.current.at = Date.now();
    return fetchContent()
      .then((remote) => {
        setLoad("ready");
        if (!remote) return;
        const json = JSON.stringify(remote);
        if (json === last.current.json) return; // ничего не поменялось — экраны не перерисовываем
        last.current.json = json;
        // настройки не пришли — держим прежние: выключенное не должно включаться от сбоя сети
        setContent((c) => ({ ...remote, config: remote.config || c.config, cities: remote.cities || c.cities, walks: remote.walks || c.walks, source: "remote" }));
      })
      .catch((err) => {
        console.warn("Supabase: не удалось загрузить туры, показываю сохранённые", err);
        setLoad("error");
      });
  }, []);
  const reload = useCallback(() => {
    setLoad("loading");
    return refresh();
  }, [refresh]);

  useEffect(() => {
    if (content.source !== "remote") return;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ tours: content.tours, config: content.config, cities: content.cities, walks: content.walks }));
    } catch {
      /* хранилище недоступно */
    }
  }, [content]);

  useEffect(() => {
    refresh();
    return onResume(() => Date.now() - last.current.at > RESUME_MS && refresh());
  }, [refresh]);

  const catalog = useMemo(() => {
    // прогулки — из кода с правками из базы, туры агентств — из базы/кэша
    const allTours = [...content.tours, ...mergeWalks(SELF_TOURS, content.walks)];
    const map = new Map(allTours.map((t) => [t.id, t]));
    return { ...content, allTours, byId: (id) => map.get(id) };
  }, [content]);

  const value = useMemo(() => {
    const city = currentCity(content.cities, cityId);
    const cities = openCities(content.cities);
    const cityTours = catalog.allTours.filter((x) => inCity(x, city.id));
    return {
      ...catalog,
      refresh,
      reload,
      toursStatus: content.source === "local" ? load : "ready",
      city,
      allCities: content.cities, // и закрытые, и точки пути («Алай») — для кабинета агентства
      cities,
      cityTours,
      selfTours: cityTours.filter((x) => x.selfGuided),
      otherTours: catalog.allTours.filter((x) => !inCity(x, city.id) && cities.some((c) => inCity(x, c.id))),
      cityName: (id) => cityName(content.cities, id, lang),
    };
  }, [catalog, content.cities, content.source, load, cityId, lang, refresh, reload]);

  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}
