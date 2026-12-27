// «Свой маршрут»: человек сам ставит точки на карте (сайт и телефон). Остановка — { lng, lat, label, free },
// free — точка на пустом месте карты: на самой карте не подписываем, хватает номера.
export const OWN_MAX = 10; // больше бесплатный сервер маршрутов и список на экране не тянут
export const OWN_WAIT_MS = 400; // ставят точки подряд — ждём паузу, потом прокладываем

export const addStop = (stops, stop) => (stops.length >= OWN_MAX ? stops : [...stops, stop]);
export const removeStop = (stops, i) => stops.filter((_, k) => k !== i);
export function moveStop(stops, i, by) {
  const to = i + by;
  if (to < 0 || to >= stops.length) return stops;
  return stops.map((s, k) => (k === i ? stops[to] : k === to ? stops[i] : s));
}

// точки поменялись: линию оставляем до новой, а когда вести не из чего — убираем
export function withStops(route, stops) {
  if (!route?.build || stops === route.stops) return route;
  const enough = stops.length + (route.start ? 1 : 0) > 1;
  return { ...route, stops, rerouted: null, loading: enough, data: enough ? route.data : null };
}
