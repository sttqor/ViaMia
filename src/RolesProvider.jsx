import { useCallback, useEffect, useState } from "react";
import { fetchAccountRoles } from "./api";
import { useAuth } from "./auth-context";
import { RolesContext } from "./roles-context";

// последняя известная роль: без сети агентство открывает свой кабинет, а не туристическую часть. Права всё равно проверяет база
const KEY = "osh-roles-v1";
const NONE = { agency: null, admin: false, guide: null, for: null };
function loadRoles() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null") || NONE;
  } catch {
    return NONE;
  }
}
function storeRoles(roles) {
  try {
    if (roles) localStorage.setItem(KEY, JSON.stringify(roles));
    else localStorage.removeItem(KEY);
  } catch {
    /* хранилище недоступно — роль узнаем из сети */
  }
}

export function RolesProvider({ children }) {
  const { user, ready: authReady } = useAuth();
  const [state, setState] = useState(loadRoles);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!user) {
      if (authReady) storeRoles(null);
      return;
    }
    let off = false;
    let retry;
    fetchAccountRoles(user.id)
      .then((r) => {
        if (off) return;
        const next = { ...r, for: user.id };
        setState(next);
        storeRoles(next);
      })
      .catch(() => {
        // не знаем роли — не решаем за человека, пробуем снова
        if (!off) retry = setTimeout(() => setTick((x) => x + 1), 5000);
      });
    return () => {
      off = true;
      clearTimeout(retry);
    };
  }, [user, authReady, tick]);

  const refresh = useCallback(() => setTick((x) => x + 1), []);
  const ready = Boolean(user) && state.for === user.id;
  const agency = ready ? state.agency : null;
  const admin = ready && state.admin;
  const guide = ready ? state.guide : null;
  // гид без своего агентства и без модерации — сразу в кабинете гида
  const home = admin ? "/admin" : agency ? "/agency" : guide ? "/guide" : null;
  return <RolesContext.Provider value={{ agency, admin, guide, ready, home, refresh }}>{children}</RolesContext.Provider>;
}
