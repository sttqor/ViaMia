// @ts-check
import { supabase } from "./supabase";

// Воронка: обезличенный счётчик «открыли тур / начали заявку» (track_event в supabase/migrations/20261231120000_funnel.sql).
// Ни человека, ни устройства не шлём. Одно событие на тур за запуск; не дошло — не важно, экран не ждёт.
const sent = new Set();
const PLATFORM = typeof document === "undefined" ? "app" : "web";

/** @param {"tour_view" | "booking_start"} event @param {string} tourId */
export function track(event, tourId) {
  const key = `${event}:${tourId}`;
  if (!supabase || !tourId || sent.has(key)) return;
  sent.add(key);
  supabase.rpc("track_event", { p_event: event, p_tour: String(tourId), p_platform: PLATFORM }).then(
    ({ error }) => error && console.warn("track", error.message),
    () => {}
  );
}
