// Переход между городами, на весь экран: козёл идёт по карте областей, пока грузится карта (рисунок — city-travel.js).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { frameFor, startTravel } from "./city-travel";
import { useContent } from "./content-context";
import { useSettings } from "./settings-context";
import "./CityTravel.css";

// ready — карта нового города нарисована (или ждать нечего). Нажатие или Escape — пропустить.
export function CityTravel({ from, to, ready, onDone }) {
  const { t } = useSettings();
  const { cityName } = useContent();
  const svg = useRef(null);
  const [size, setSize] = useState(() => [window.innerWidth, window.innerHeight]);
  useEffect(() => {
    const onResize = () => setSize([window.innerWidth, window.innerHeight]);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const live = useRef({ ready, onDone });
  useEffect(() => {
    live.current = { ready, onDone };
  });
  const [a, b] = [cityName(from.id), cityName(to.id)];
  const frame = frameFor({ ...from, name: a }, { ...to, name: b }, ...size);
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
  return createPortal(
    <div className="travel" onClick={onDone} role="status">
      <svg ref={svg} viewBox={frame.viewBox} style={{ "--gt-name": `${frame.name}px` }} aria-hidden="true" />
      <div className="travel-text">
        <b>{a} → {b}</b>
        <span>{t("city.opening")}</span>
      </div>
      <small>© OpenStreetMap</small>
    </div>,
    document.body
  );
}
