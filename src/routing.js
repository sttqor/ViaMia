// Прокладка маршрута по улицам: OSRM на серверах FOSSGIS (бесплатно, без ключа, CORS открыт).
// Пешком — routed-foot, на машине — routed-car. Не ответил — прямые линии (approx): это направление, а не дорога,
// поэтому без времени и без навигатора — в горах прямая ведёт через реку и обрыв.

const BASE = {
  foot: "https://routing.openstreetmap.de/routed-foot/route/v1/foot",
  car: "https://routing.openstreetmap.de/routed-car/route/v1/driving",
};
const cache = new Map();
const TIMEOUT_MS = 10000; // сервер молчит — прямые линии, а не вечная загрузка

// расстояние по прямой, км
export function distKm(a, b) {
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function straight(points) {
  let km = 0;
  for (let i = 1; i < points.length; i++) km += distKm(points[i - 1], points[i]);
  return { coords: points, distance: km * 1000, duration: null, legs: [], approx: true };
}

// points — [[lng, lat], …] в порядке обхода. Возвращает { coords, distance (м), duration (с; null у approx), approx }
export async function fetchRoute(points, mode = "foot", signal) {
  if (points.length < 2) return { coords: points, distance: 0, duration: 0, approx: false };
  const path = points.map(([lng, lat]) => `${lng.toFixed(6)},${lat.toFixed(6)}`).join(";");
  const key = `${mode}|${path}`;
  if (cache.has(key)) return cache.get(key);
  const ctrl = new AbortController(); // AbortSignal.timeout / any в Hermes нет
  const stop = () => ctrl.abort();
  const timer = setTimeout(stop, TIMEOUT_MS);
  if (signal?.aborted) stop();
  signal?.addEventListener("abort", stop);
  try {
    // steps=true — пошаговые манёвры для навигатора (navigation.js)
    const r = await fetch(`${BASE[mode]}/${path}?overview=full&geometries=geojson&steps=true`, { signal: ctrl.signal });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    const route = j.routes?.[0];
    if (j.code !== "Ok" || !route) throw new Error(j.code || "no route");
    const res = {
      coords: route.geometry.coordinates,
      distance: route.distance,
      duration: route.duration,
      legs: route.legs.map((l) => ({ steps: l.steps.map((s) => ({ name: s.name, maneuver: s.maneuver })) })),
      approx: false,
    };
    cache.set(key, res);
    return res;
  } catch (err) {
    if (signal?.aborted) throw err;
    return straight(points);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}

// текущее местоположение или null (без ошибки — просто нет)
// где человек, если он уже разрешал геолокацию; сами не спрашиваем
export async function knownPosition() {
  try {
    const { state } = await navigator.permissions.query({ name: "geolocation" });
    return state === "granted" ? await getPosition(8000, 10 * 60000) : null;
  } catch {
    return null;
  }
}

export function getPosition(timeout = 8000, maximumAge = 60000) {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve([p.coords.longitude, p.coords.latitude]),
      () => resolve(null),
      { enableHighAccuracy: true, timeout, maximumAge },
    );
  });
}
