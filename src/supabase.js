import { createClient } from "@supabase/supabase-js";

// Ключи берутся из .env (локально) или из Environment Variables в Vercel:
//   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
// anon-ключ публичный — доступ ограничивают правила RLS в supabase/schema.sql.
// service_role ключ сюда НИКОГДА не класть.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Плохая сеть: запрос без ответа обрываем, чтобы кнопка/загрузка не висели вечно, а показали «повторить».
const REQUEST_TIMEOUT_MS = 30000;
const UPLOAD_TIMEOUT_MS = 180000; // документ агентства — до 10 МБ
const timeoutFor = (url) => (String(url?.url ?? url).includes("/storage/v1/object/") ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
function fetchWithTimeout(input, init = {}) {
  if (init.signal || typeof AbortSignal?.timeout !== "function") return fetch(input, init);
  return fetch(input, { ...init, signal: AbortSignal.timeout(timeoutFor(input)) });
}

// Вернулись от Google / Apple с ошибкой или отменой (?error=… или #error=…): запоминаем, чтобы App показал
// её на экране входа, и чистим адрес
export const oauthFailed = /[?#&]error=/.test(window.location.search + window.location.hash);
if (oauthFailed) window.history.replaceState(window.history.state, "", window.location.pathname);

// вернулись в приложение (телефон — mobile/lib/supabase.js); отдаёт отписку
export function onResume(fn) {
  const check = () => document.visibilityState === "visible" && fn();
  document.addEventListener("visibilitychange", check);
  return () => document.removeEventListener("visibilitychange", check);
}

// null — Supabase не настроен, приложение работает на данных из data.js
/** @type {import("@supabase/supabase-js").SupabaseClient<import("./db-types").Database> | null} */
export const supabase = url && anonKey ? createClient(url, anonKey, {
  global: { fetch: fetchWithTimeout },
  // pkce: в адрес страницы приходит одноразовый код, а не сами ключи входа (как в телефоне)
  auth: { flowType: "pkce" },
}) : null;
