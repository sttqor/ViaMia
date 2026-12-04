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

// null — Supabase не настроен, приложение работает на данных из data.js
export const supabase = url && anonKey ? createClient(url, anonKey, { global: { fetch: fetchWithTimeout } }) : null;
