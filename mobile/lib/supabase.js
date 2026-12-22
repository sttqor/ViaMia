import { AppState } from "react-native";
import { createClient } from "@supabase/supabase-js";

// anon-ключ публичный — доступ ограничивают RLS в базе
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// вернулись в приложение (сайт — src/supabase.js); отдаёт отписку
export function onResume(fn) {
  const sub = AppState.addEventListener("change", (s) => s === "active" && fn());
  return () => sub.remove();
}

// плохая сеть: запрос без ответа обрываем, как на сайте, — экран покажет «повторить», а не вечную загрузку
const REQUEST_TIMEOUT_MS = 30000;
const UPLOAD_TIMEOUT_MS = 180000; // документ агентства — до 10 МБ
const timeoutFor = (url) => (String(url?.url ?? url).includes("/storage/v1/object/") ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
function fetchWithTimeout(input, init = {}) {
  if (init.signal) return fetch(input, init);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutFor(input));
  return fetch(input, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

// сессия — в localStorage (expo-sqlite, см. index.js), переживает перезапуск
export const supabase =
  url && anonKey
    ? createClient(url, anonKey, { global: { fetch: fetchWithTimeout }, auth: { storage: globalThis.localStorage, detectSessionInUrl: false, flowType: "pkce" } })
    : null;

// в фоне токен не обновляем, при возврате — снова
if (supabase)
  AppState.addEventListener("change", (s) =>
    s === "active" ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh()
  );
