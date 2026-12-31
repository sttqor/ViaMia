// Маленькие карты: точка в карточке тура (MiniMap) и выбор точки в кабинете агентства (PickMap). Большая — OshMap.jsx.
import { useCallback, useEffect, useRef } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { styleFont } from "./mapStyle";
import { fc, point, useMapLibre } from "./useMapLibre";
import "./OshMap.css";

// ── маленькая карта в карточке тура/факта ───────────────────────

const MINI_OPTS = { interactive: false };

// zoom 15 — дом в городе; для мест в горах меньше, чтобы был виден путь к ним
export function MiniMap({ lat, lng, label, zoom = 15 }) {
  const ref = useRef(null);
  const posRef = useRef({ lat, lng, label, zoom });
  useEffect(() => {
    posRef.current = { lat, lng, label, zoom };
  });

  const onStyle = useCallback((map) => {
    const { lat: la, lng: ln, label: lb, zoom: z } = posRef.current;
    map.jumpTo({ center: [ln, la], zoom: z });
    map.addSource("spot", { type: "geojson", data: fc([point(ln, la, { label: lb })]) });
    map.addLayer({
      id: "spot",
      type: "symbol",
      source: "spot",
      layout: {
        "icon-image": "pin-tours",
        "icon-allow-overlap": true,
        "text-field": ["get", "label"],
        "text-font": styleFont(map.getStyle()),
        "text-size": 12,
        "text-offset": [0, 1.6],
        "text-anchor": "top",
      },
      paint: { "text-color": "#1E2638", "text-halo-color": "#FFFFFF", "text-halo-width": 1.5 },
    });
  }, []);

  const { mapRef, ready } = useMapLibre(ref, { ...MINI_OPTS, center: [lng, lat], zoom }, onStyle);

  // сменилось место — двигаем точку, карту не пересоздаём
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map?.getSource("spot")) return;
    map.getSource("spot").setData(fc([point(lng, lat, { label })]));
    map.jumpTo({ center: [lng, lat] });
  }, [lat, lng, label, ready, mapRef]);

  return <div ref={ref} className="mini-map" />;
}

// ── выбор точки: кабинет агентства (точка встречи тура) ─────────
// Тап по карте или перетаскивание метки → onPick({ lat, lng })
const PICK_OPTS = { zoom: 14, maxZoom: 19, minZoom: 9 };

export function PickMap({ lat, lng, onPick }) {
  const ref = useRef(null);
  const posRef = useRef({ lat, lng });
  const onPickRef = useRef(onPick);
  useEffect(() => {
    posRef.current = { lat, lng };
    onPickRef.current = onPick;
  });

  const onStyle = useCallback((map) => {
    const { lat: la, lng: ln } = posRef.current;
    map.addSource("spot", { type: "geojson", data: fc([point(ln, la, {})]) });
    map.addLayer({
      id: "spot",
      type: "symbol",
      source: "spot",
      layout: { "icon-image": "pin-tours", "icon-allow-overlap": true },
    });
    if (map.__pickBound) return; // после смены темы обработчик уже висит
    map.__pickBound = true;
    map.on("click", (e) => {
      const next = { lat: +e.lngLat.lat.toFixed(6), lng: +e.lngLat.lng.toFixed(6) };
      onPickRef.current?.(next);
    });
  }, []);

  const { mapRef, ready } = useMapLibre(ref, { ...PICK_OPTS, center: [lng, lat] }, onStyle);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map?.getSource("spot")) return;
    map.getSource("spot").setData(fc([point(lng, lat, {})]));
    if (!map.getBounds().contains([lng, lat])) map.jumpTo({ center: [lng, lat] });
  }, [lat, lng, ready, mapRef]);

  return <div ref={ref} className="mini-map pick-map" />;
}
