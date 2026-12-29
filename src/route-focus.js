// Карта «в режиме маршрута» (сайт и телефон): лишние метки гаснут, остаются линия, старт, остановки и цель.
export const PIN_FADE_MS = 300;

// точки маршрута: start — откуда (если это не «я», у меня своя точка), stop — остановки по порядку, end — цель
export function routePoints(route) {
  if (!route) return [];
  const start = route.start && !route.startIsMe ? [{ lng: route.start[0], lat: route.start[1], n: "", label: "", kind: "start" }] : [];
  const last = route.stops.length - 1;
  return [...start, ...route.stops.map((s, i) => ({ lng: s.lng, lat: s.lat, n: String(i + 1), label: s.free ? "" : s.label || "", kind: i === last ? "end" : "stop" }))];
}

// цель крупнее и терракотовая, остальные — индиго
export const STOP_RADIUS = ["match", ["get", "kind"], "end", 15, "start", 7, 11];
export const stopColor = (accent, ink) => ["match", ["get", "kind"], "end", accent, ink];
