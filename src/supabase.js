import { createClient } from "@supabase/supabase-js";

// Ключи берутся из .env (локально) или из Environment Variables в Vercel:
//   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
// anon-ключ публичный — доступ ограничивают правила RLS в supabase/schema.sql.
// service_role ключ сюда НИКОГДА не класть.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Плохая сеть: запрос без ответа обрываем, чтобы кнопка/загрузка не висели вечно, а показали «повторить».
// 30 с — с запасом на загрузку фото профиля по мобильной сети.
const REQUEST_TIMEOUT_MS = 30000;
function fetchWithTimeout(input, init = {}) {
  if (init.signal || typeof AbortSignal?.timeout !== "function") return fetch(input, init);
  return fetch(input, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
}

// Вернулись от Google / Apple с ошибкой или отменой (?error=… или #error=…): запоминаем, чтобы App показал
// её на экране входа, и чистим адрес
export const oauthFailed = /[?#&]error=/.test(window.location.search + window.location.hash);
if (oauthFailed) window.history.replaceState(window.history.state, "", window.location.pathname);

// null — Supabase не настроен, приложение работает на данных из data.js
export const supabase = url && anonKey ? createClient(url, anonKey, {
  global: { fetch: fetchWithTimeout },
  // pkce: в адрес страницы приходит одноразовый код, а не сами ключи входа (как в телефоне)
  auth: { flowType: "pkce" },
}) : null;
