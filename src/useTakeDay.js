// «Взять день с собой»: путь между точками и карта города ложатся в телефон, без сети день открывается с карты.
// Билеты и точки маршрута и так лежат на устройстве. Карту скачивает каждый по-своему: map — { download, saved }.
import { useState } from "react";
import { defaultMode } from "./cities.js";
import { keepDay, keptDay } from "./routing.js";
import { offlineMb } from "./tiles.js";

export function useTakeDay(items, city, map) {
  const points = items.filter((x) => x.lat != null && x.lng != null).map((x) => [x.lng, x.lat]);
  const [run, setRun] = useState({ pct: null, error: false });
  const ready = keptDay(points, defaultMode(city)) && Boolean(map.saved(city.id));

  async function take() {
    if (run.pct != null) return;
    setRun({ pct: 0, error: false });
    try {
      await keepDay(points, defaultMode(city));
      if (!map.saved(city.id)) await map.download(city, (done, total) => setRun({ pct: Math.round((done / total) * 100), error: false }));
      setRun({ pct: null, error: false });
    } catch (err) {
      console.warn("день не скачался", err);
      setRun({ pct: null, error: true });
    }
  }
  return { ...run, ready, take, can: points.length > 1 && Boolean(city.bbox), mb: map.saved(city.id) ? 0 : offlineMb(city.id) };
}
