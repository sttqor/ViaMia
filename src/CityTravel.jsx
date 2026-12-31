// Загрузка карты: козёл идёт по карте областей в новый город или стоит в том же (рисунок — city-travel.js).
import { useEffect, useRef } from "react";
import { startTravel, VIEW } from "./city-travel";
import { useContent } from "./content-context";
import { useSettings } from "./settings-context";
import "./CityTravel.css";

// from — город, чью карту видели последней; ready — карта нового нарисована. Нажатие или Escape — пропустить.
export function CityTravel({ from, to, ready, onDone }) {
  const { t } = useSettings();
  const { cityName } = useContent();
  const svg = useRef(null);
  const live = useRef({ ready, onDone });
  useEffect(() => {
    live.current = { ready, onDone };
  });
  const [a, b] = [cityName(from.id), cityName(to.id)];
  const moved = from.id !== to.id;
  useEffect(() => {
    const done = () => live.current.onDone();
    const stop = startTravel(svg.current, {
      from: { lat: from.lat, lng: from.lng, name: a },
      to: { lat: to.lat, lng: to.lng, name: b },
      isReady: () => live.current.ready,
      still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      onDone: done,
    });
    const onKey = (e) => e.key === "Escape" && done();
    window.addEventListener("keydown", onKey);
    return () => {
      stop();
      window.removeEventListener("keydown", onKey);
    };
  }, [from.lat, from.lng, to.lat, to.lng, a, b]);
  return (
    <div className={`travel ${moved ? "" : "is-still"}`} onClick={onDone} role="status">
      <div className="travel-card">
        <svg ref={svg} viewBox={VIEW.join(" ")} aria-hidden="true" />
        <small>© OpenStreetMap</small>
      </div>
      <b>{moved ? `${a} → ${b}` : b}</b>
      <span>{t("city.opening")}</span>
    </div>
  );
}
