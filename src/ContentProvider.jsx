import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ContentContext } from "./content-context";
import { FACTS } from "./data";
import { fetchContent } from "./api";
import { onResume } from "./supabase";
import { SELF_TOURS } from "./selfTours";

// Откуда берутся туры и факты:
// 1) сразу — из кэша прошлой загрузки; первый запуск — без туров агентств («Скоро»);
// 2) затем — свежие из Supabase, и снова при возврате в приложение. База недоступна — остаётся шаг 1;
//    ответила «туров нет» — показываем, что их нет.
const CACHE_KEY = "osh-guide-content-v1";
const RESUME_MS = 60 * 1000; // чаще при возврате не перечитываем
const DEFAULT_CONFIG = { minVersion: null, nearbyOn: true };

function loadInitial() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (Array.isArray(cached?.tours)) return { tours: cached.tours, facts: cached.facts || [], config: cached.config || DEFAULT_CONFIG, source: "cache" };
  } catch {
    /* кэша нет */
  }
  // туры из data.js не показываем: в базе они скрыты, при первом открытии мелькали бы
  return { tours: [], facts: FACTS, config: DEFAULT_CONFIG, source: "local" };
}

export function ContentProvider({ children }) {
  const [content, setContent] = useState(loadInitial);
  const last = useRef({ at: 0, json: "" });

  const refresh = useCallback(() => {
    last.current.at = Date.now();
    return fetchContent()
      .then((remote) => {
        if (!remote) return;
        const json = JSON.stringify(remote);
        if (json === last.current.json) return; // ничего не поменялось — экраны не перерисовываем
        last.current.json = json;
        // настройки не пришли — держим прежние: выключенное не должно включаться от сбоя сети
        setContent((c) => ({ ...remote, config: remote.config || c.config, source: "remote" }));
      })
      .catch((err) => console.warn("Supabase: не удалось загрузить туры, показываю сохранённые", err));
  }, []);

  useEffect(() => {
    if (content.source !== "remote") return;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ tours: content.tours, facts: content.facts, config: content.config }));
    } catch {
      /* хранилище недоступно */
    }
  }, [content]);

  useEffect(() => {
    refresh();
    return onResume(() => Date.now() - last.current.at > RESUME_MS && refresh());
  }, [refresh]);

  const value = useMemo(() => {
    // самостоятельные туры всегда из кода, туры агентств — из базы/кэша
    const allTours = [...content.tours, ...SELF_TOURS];
    const map = new Map(allTours.map((t) => [t.id, t]));
    return { ...content, selfTours: SELF_TOURS, allTours, byId: (id) => map.get(id), refresh };
  }, [content, refresh]);

  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}
