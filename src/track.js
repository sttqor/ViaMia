// @ts-check
import { supabase } from "./supabase";

// Обезличенные счётчики: воронка туров (track_event, supabase/migrations/20261231120000_funnel.sql)
// и что делают без гида (track_usage, 20261231180000_usage.sql). Ни человека, ни устройства, ни текста поиска не шлём.
// Одно и то же за запуск — один раз; не дошло — не важно, экран не ждёт.
const sent = new Set();
const PLATFORM = typeof document === "undefined" ? "app" : "web";

/** @param {string} key @returns {boolean} */
const first = (key) => !!supabase && !sent.has(key) && !!sent.add(key);

/** @param {PromiseLike<{ error: { message: string } | null }>} request */
const forget = (request) => void request.then(({ error }) => error && console.warn("track", error.message), () => {});

/** @param {"tour_view" | "booking_start"} event @param {string} tourId */
export function track(event, tourId) {
  if (tourId && first(`${event}:${tourId}`)) forget(/** @type {NonNullable<typeof supabase>} */ (supabase).rpc("track_event", { p_event: event, p_tour: String(tourId), p_platform: PLATFORM }));
}

/** what — чтобы не считать одно и то же дважды, в базу не уходит
 * @param {"walk_open" | "route_add" | "route_build" | "share" | "search_empty"} event @param {string} cityId @param {string} [what] */
export function trackUse(event, cityId, what = "") {
  if (first(`${event}:${cityId}:${what}`)) forget(/** @type {NonNullable<typeof supabase>} */ (supabase).rpc("track_usage", { p_event: event, p_city: cityId, p_platform: PLATFORM }));
}
