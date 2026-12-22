// Карта на MapLibre + бесплатные векторные тайлы OpenFreeMap (без ключа и лимитов).
// Движок и стиль — useMapLibre.js (грузятся отдельно: поиск и список мест работают сразу),
// карточки снизу — MapSheets.jsx. Места города (кафе, музеи, мечети…) — из OpenStreetMap,
// выгружены заранее в places-osm.json скриптом scripts/fetch-places.mjs.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { AnimatePresence, motion } from "motion/react";
import { List, MapPin, Navigation, RotateCw, Search, X } from "lucide-react";
import PLACES from "./places-osm.json";
import { SHEET } from "./components/shared";
import { C_CULTURE, CAT, MAP_GROUPS, styleFont } from "./mapStyle";
import { CITY } from "./data";
import { fallbackOf } from "./i18n";
import { distKm, fetchRoute, getPosition } from "./routing";
import { primeSpeech } from "./navigation";
import { Navigator } from "./Navigator";
import { NearbyLayer } from "./NearbyLayer.jsx";
import { PlaceList, PlaceSheet, RouteSheet } from "./MapSheets.jsx";
import { useSettings } from "./settings-context";
import { useBackClose } from "./useBackClose.js";
import { distanceM, walkMinutes } from "./twogis";
import { CAT_GROUPS, beenId, inCat, nearPlaces, savedPlaceId, savedPlaces } from "./place-card";
import { placeMatches, useStreets } from "./place-search";
import { boundsOf, fc, point, useMapLibre } from "./useMapLibre";
import "./OshMap.css";

// ── маленькая карта в карточке тура/факта ───────────────────────

const MINI_OPTS = { interactive: false, zoom: 15 };

export function MiniMap({ lat, lng, label }) {
  const ref = useRef(null);
  const posRef = useRef({ lat, lng, label });
  useEffect(() => {
    posRef.current = { lat, lng, label };
  });

  const onStyle = useCallback((map) => {
    const { lat: la, lng: ln, label: lb } = posRef.current;
    map.jumpTo({ center: [ln, la], zoom: 15 });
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

  const { mapRef, ready } = useMapLibre(ref, { ...MINI_OPTS, center: [lng, lat] }, onStyle);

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

// ── большая карта: туры + важные места ──────────────────────────

const EXPLORE_OPTS = { center: [CITY.lng, CITY.lat], zoom: 14, maxZoom: 19, minZoom: 10, memo: {} };

// линия маршрута и номера остановок для источников карты
function routeLine(r) {
  const coords = r?.data?.coords;
  if (!coords || coords.length < 2) return fc([]);
  return fc([{ type: "Feature", geometry: { type: "LineString", coordinates: coords }, properties: { approx: Boolean(r.data.approx) } }]);
}
function routeStops(r) {
  if (!r) return fc([]);
  return fc(r.stops.map((s, i) => point(s.lng, s.lat, { n: String(i + 1) })));
}
// дальше этого от центра — значит, человек не в Оше, и маршрут от него не нужен
const NEAR_OSH_KM = 40;
const CENTER = [CITY.lng, CITY.lat];
const SHEET_OFFSET = [0, -110]; // место — выше середины: снизу его карточка
const SLOW_LIST_MS = 1500; // карта грузится дольше — показываем список мест
// выбранное место — крупной меткой; обычную под ней прячем
function showPicked(map, p, label) {
  map.getSource("picked")?.setData(fc(p ? [point(p.lng, p.lat, { icon: `pin-${p.cat}`, label })] : []));
  if (map.getLayer("places")) map.setFilter("places", p ? ["!=", ["get", "id"], p.id] : null);
}

// nav — маршрут дня из вкладки «Маршрут»: { stops: [{ lng, lat, label }] }; onNavEnd — его закрыли
const NONE = new Set();

// placeId — открыть сразу карточку места (ссылка «поделиться», «Избранное»); saved / onToggleSave — избранное
export function ExploreMap({ items, onOpen, nav, onNavEnd, placeId, saved = NONE, onToggleSave }) {
  const { t, loc, lang } = useSettings();
  const ref = useRef(null);
  const wrapRef = useRef(null);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [picked, setPicked] = useState(() => PLACES.find((p) => p.id === placeId) || null);
  const [list, setList] = useState(false); // список «рядом»
  // системная «назад» закрывает карточку места, а не уводит с карты
  const closePicked = useBackClose(Boolean(picked), () => setPicked(null));
  const pickedRef = useRef(picked);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState(false);
  const [me, setMe] = useState(null); // [lng, lat] — для расстояний
  const [searchOpen, setSearchOpen] = useState(false);
  const userPos = useRef(null);
  const watchId = useRef(null);
  useEffect(() => () => watchId.current != null && navigator.geolocation?.clearWatch(watchId.current), []);
  // активный маршрут: { title, stops, start, startIsMe, note, mode, ready, data, loading }
  // ready — точка старта уже выбрана (ждём геолокацию), только тогда прокладываем
  const [route, setRoute] = useState(null);
  const routeRef = useRef(null);
  // пошаговое ведение: null | "live" | "demo"
  const [navMode, setNavMode] = useState(null);
  const navModeRef = useRef(null);
  useEffect(() => {
    routeRef.current = route;
    navModeRef.current = navMode;
    pickedRef.current = picked;
  });
  const listOn = list && !picked && !route;
  const closeList = useBackClose(listOn, () => setList(false));
  // системная «назад»: из навигатора — к обзору маршрута, из обзора — закрыть маршрут (а не уйти с карты)
  useBackClose(Boolean(route), () => {
    if (!navModeRef.current) return endRoute();
    stopNav();
    return true;
  });
  const onOpenRef = useRef(onOpen);
  const itemsRef = useRef(items);
  useEffect(() => {
    onOpenRef.current = onOpen;
    itemsRef.current = items;
  });

  const placeName = useCallback(
    (p) => (fallbackOf(lang) === "ru" ? p.name : p.name_en || p.name) || t("map.poi.noName"),
    [lang, t],
  );

  // что видно с учётом чипа и поиска
  const { tourFeatures, placeFeatures, count } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const showTours = cat === "all" || cat === "tours";
    const tours = showTours
      ? items.filter((raw) => {
          if (raw.lat == null || raw.lng == null) return false;
          if (!q) return true;
          const e = loc(raw);
          return `${e.title} ${e.place} ${e.type} ${raw.title} ${raw.place}`.toLowerCase().includes(q);
        })
      : [];
    const places =
      cat === "tours"
        ? []
        : PLACES.filter((p) => {
            if (!inCat(p, cat, saved)) return false;
            if (!q) return true;
            return placeMatches(p, q, t(`map.cat.${p.cat}`));
          });
    return {
      tourFeatures: tours.map((raw) => point(raw.lng, raw.lat, { id: raw.id, label: loc(raw).title })),
      placeFeatures: places.map((p) =>
        point(p.lng, p.lat, { id: p.id, cat: p.cat, icon: `pin-${p.cat}`, prio: CAT[p.cat]?.prio ?? 9, label: placeName(p) }),
      ),
      count: tours.length + places.length,
    };
  }, [items, query, cat, saved, loc, t, placeName]);

  const dataRef = useRef({ tourFeatures, placeFeatures });
  useEffect(() => {
    dataRef.current = { tourFeatures, placeFeatures };
  });

  const onStyle = useCallback((map) => {
    const font = styleFont(map.getStyle());
    const dark = document.documentElement.dataset.theme === "dark";
    const text = dark ? "#EDE7DD" : "#1E2638";
    const halo = dark ? "#12161F" : "#FFFFFF";

    // линия маршрута — под метками
    const r = routeRef.current;
    map.addSource("route", { type: "geojson", data: routeLine(r) });
    map.addSource("route-stops", { type: "geojson", data: routeStops(r) });
    map.addLayer({
      id: "route-casing",
      type: "line",
      source: "route",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": "#FFFFFF", "line-width": 9, "line-opacity": dark ? 0.25 : 0.9 },
    });
    map.addLayer({
      id: "route-line",
      type: "line",
      source: "route",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": "#D4532B", "line-width": 5 },
    });
    // прямые линии (сервис маршрутов не ответил) — пунктиром
    map.addLayer({
      id: "route-approx",
      type: "line",
      source: "route",
      filter: ["==", ["get", "approx"], true],
      layout: { "line-join": "round" },
      paint: { "line-color": dark ? "#12161F" : "#FAF6F0", "line-width": 3, "line-dasharray": [1, 2] },
    });

    map.addSource("places", { type: "geojson", data: fc(dataRef.current.placeFeatures) });
    map.addSource("tours", { type: "geojson", data: fc(dataRef.current.tourFeatures) });
    map.addSource("me", { type: "geojson", data: fc(userPos.current ? [point(userPos.current[0], userPos.current[1], {})] : []) });

    map.addLayer({
      id: "places",
      type: "symbol",
      source: "places",
      layout: {
        "icon-image": ["get", "icon"],
        "icon-size": ["interpolate", ["linear"], ["zoom"], 12, 0.7, 16, 1],
        "symbol-sort-key": ["get", "prio"],
        "text-field": ["step", ["zoom"], "", 15, ["get", "label"]],
        "text-font": font,
        "text-size": 11,
        "text-offset": [0, 1.3],
        "text-anchor": "top",
        "text-optional": true,
        "text-max-width": 9,
      },
      paint: { "text-color": text, "text-halo-color": halo, "text-halo-width": 1.4 },
    });
    map.addLayer({
      id: "tours",
      type: "symbol",
      source: "tours",
      layout: {
        "icon-image": "pin-tours",
        "icon-allow-overlap": true,
        "text-field": ["step", ["zoom"], "", 13, ["get", "label"]],
        "text-font": font,
        "text-size": 12,
        "text-offset": [0, 1.6],
        "text-anchor": "top",
        "text-optional": true,
        "text-max-width": 10,
      },
      paint: { "text-color": text, "text-halo-color": halo, "text-halo-width": 1.6 },
    });
    // «я»: точка, а в навигации (есть heading) — стрелка по ходу движения
    map.addLayer({
      id: "me",
      type: "circle",
      source: "me",
      filter: ["!", ["has", "heading"]],
      paint: { "circle-radius": 8, "circle-color": "#1E2638", "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 3 },
    });
    map.addLayer({
      id: "me-arrow",
      type: "symbol",
      source: "me",
      filter: ["has", "heading"],
      layout: {
        "icon-image": "nav-arrow",
        "icon-rotate": ["get", "heading"],
        "icon-rotation-alignment": "map",
        "icon-pitch-alignment": "map",
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
      },
    });
    // выбранное место — крупнее остальных
    map.addSource("picked", { type: "geojson", data: fc([]) });
    map.addLayer({
      id: "picked",
      type: "symbol",
      source: "picked",
      layout: {
        "icon-image": ["get", "icon"],
        "icon-size": 1.6,
        "icon-allow-overlap": true,
        "text-field": ["get", "label"],
        "text-font": font,
        "text-size": 13,
        "text-offset": [0, 1.8],
        "text-anchor": "top",
        "text-max-width": 10,
      },
      paint: { "text-color": text, "text-halo-color": halo, "text-halo-width": 1.8 },
    });
    if (pickedRef.current) showPicked(map, pickedRef.current, pickedRef.current.name);
    // номера остановок маршрута — поверх всех меток
    map.addLayer({
      id: "route-stops",
      type: "circle",
      source: "route-stops",
      paint: { "circle-radius": 11, "circle-color": "#1E2638", "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 2.5 },
    });
    map.addLayer({
      id: "route-stops-num",
      type: "symbol",
      source: "route-stops",
      layout: { "text-field": ["get", "n"], "text-font": font, "text-size": 12, "text-allow-overlap": true },
      paint: { "text-color": "#FFFFFF" },
    });

    // обработчики вешаем один раз на карту (слои с этими id появляются после каждой смены стиля)
    if (!map.__oshHandlers) {
      map.__oshHandlers = true;
      // тап по пустой карте закрывает поиск и карточку места (тап по метке её тут же откроет снова)
      map.on("click", (ev) => {
        setSearchOpen(false);
        const hit = map.queryRenderedFeatures(ev.point, { layers: ["tours", "places"].filter((l) => map.getLayer(l)) });
        if (hit.length) return;
        setPicked(null);
        setList(false);
      });
      map.on("dragstart", () => setSearchOpen(false));
      map.on("click", "tours", (ev) => {
        const id = ev.features?.[0]?.properties?.id;
        const raw = itemsRef.current.find((x) => String(x.id) === String(id));
        if (raw) onOpenRef.current(raw);
      });
      map.on("click", "places", (ev) => {
        const id = ev.features?.[0]?.properties?.id;
        const p = PLACES.find((x) => x.id === id);
        if (!p) return;
        setPicked(p);
        map.easeTo({ center: [p.lng, p.lat], offset: SHEET_OFFSET, duration: 400 });
      });
      for (const layer of ["tours", "places"]) {
        map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
      }
    }
  }, []);

  const { mapRef, failed, ready, retry } = useMapLibre(ref, EXPLORE_OPTS, onStyle);

  // место выбрали из списка, пока карта грузилась (или пришли по ссылке), — показываем его, как только она готова
  useEffect(() => {
    const p = pickedRef.current;
    if (ready && p) mapRef.current?.easeTo({ center: [p.lng, p.lat], zoom: 16, offset: SHEET_OFFSET, duration: 0 });
  }, [ready, mapRef]);
  useEffect(() => {
    if (ready && mapRef.current) showPicked(mapRef.current, picked, picked && placeName(picked));
  }, [picked, ready, mapRef, placeName]);

  // связь медленная — не держим человека у пустой карты: открываем список мест
  useEffect(() => {
    if (ready) return undefined;
    const id = setTimeout(() => !routeRef.current && !pickedRef.current && setList(true), SLOW_LIST_MS);
    return () => clearTimeout(id);
  }, [ready]);

  // фильтр/поиск поменялись — обновляем данные слоёв, карту не трогаем
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    map.getSource("places")?.setData(fc(placeFeatures));
    map.getSource("tours")?.setData(fc(tourFeatures));
  }, [placeFeatures, tourFeatures, ready, mapRef]);

  // выбрали категорию — показываем все её места в кадре
  function pickCat(id) {
    setCat(id);
    setPicked(null);
    setList(id !== "all" && id !== "tours");
    const map = mapRef.current;
    if (!map || id === "all") return;
    const pts =
      // в кадр — только туры по Ошу: походы на Памир и Иссык-Куль утащили бы карту на всю страну
      id === "tours"
        ? items.filter((x) => x.lat != null && distanceM(CENTER, [x.lng, x.lat]) < 15000).map((x) => [x.lng, x.lat])
        : PLACES.filter((p) => inCat(p, id, saved)).map((p) => [p.lng, p.lat]);
    if (pts.length === 0) return;
    map.fitBounds(boundsOf(pts), { padding: { top: 150, bottom: id === "tours" ? 140 : 380, left: 40, right: 40 }, maxZoom: 16, duration: 600 });
  }

  // ── маршрут внутри приложения ──
  // Старт: где человек сейчас (если он в Оше). Иначе для одной цели — центр города,
  // а маршрут дня — просто от первой остановки.
  const startRoute = useCallback(
    async (stops, title) => {
      setPicked(null);
      const mode = routeRef.current?.mode || "foot";
      setRoute({ title, stops, start: null, startIsMe: false, note: null, mode, ready: false, data: null, loading: true });
      const me = await getPosition();
      if (me) {
        userPos.current = me;
        mapRef.current?.getSource("me")?.setData(fc([point(me[0], me[1], {})]));
      }
      const near = Boolean(me) && distKm(me, CENTER) < NEAR_OSH_KM;
      let start = null;
      let note = null;
      if (near) start = me;
      else if (stops.length === 1) {
        start = CENTER;
        note = me ? "map.nav.fromCenter" : "map.nav.noGeo";
      }
      // пока ждали геолокацию, маршрут могли закрыть или начать другой
      setRoute((r) => (r && r.stops === stops ? { ...r, start, startIsMe: near, note, ready: true } : r));
    },
    [mapRef],
  );

  // старт выбран / сменились точки или способ — прокладываем заново
  const routeKey = route?.ready ? JSON.stringify([route.start, route.stops.map((s) => [s.lng, s.lat]), route.mode]) : "";
  useEffect(() => {
    const r = routeRef.current;
    if (!routeKey || !r) return undefined;
    if (r.rerouted && r.rerouted === r.start) return undefined; // навигатор уже проложил этот путь сам
    const pts = [...(r.start ? [r.start] : []), ...r.stops.map((s) => [s.lng, s.lat])];
    const ctrl = new AbortController();
    fetchRoute(pts, r.mode, ctrl.signal)
      .then((data) => setRoute((x) => (x ? { ...x, data, loading: false } : x)))
      .catch(() => {});
    return () => ctrl.abort();
  }, [routeKey]);

  // весь маршрут в кадр — над карточкой, какой бы высоты она ни была
  const fitRoute = useCallback(
    (coords) => {
      const wrap = wrapRef.current?.getBoundingClientRect();
      const sheet = wrapRef.current?.querySelector(".map-route")?.getBoundingClientRect();
      const bottom = wrap && sheet ? Math.min(wrap.bottom - sheet.top + 40, wrap.height - 200) : 320;
      const map = mapRef.current;
      if (!map) return;
      // навигатор мог не успеть вернуть камеру — его отступы сложились бы с нашими
      map.stop();
      map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
      map.fitBounds(boundsOf(coords), { padding: { top: 70, bottom, left: 56, right: 56 }, maxZoom: 17, pitch: 0, bearing: 0, duration: 700 });
    },
    [mapRef],
  );

  // нарисовать маршрут и показать его целиком
  const routeData = route?.data;
  const routeOn = Boolean(route);
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const r = routeRef.current;
    map.getSource("route")?.setData(routeLine(r));
    map.getSource("route-stops")?.setData(routeStops(r));
    const coords = routeData?.coords;
    // в навигации камерой управляет Navigator — весь маршрут в кадр не показываем
    if (coords?.length > 1 && !navModeRef.current) fitRoute(coords);
  }, [routeData, routeOn, ready, mapRef, fitRoute]);

  // маршрут дня пришёл из вкладки «Маршрут»
  useEffect(() => {
    if (!nav?.stops?.length) return undefined;
    // старт — не прямо в эффекте, а следующим тиком (без лишнего каскада рендеров)
    const id = setTimeout(() => startRoute(nav.stops, t("map.nav.dayTitle")), 0);
    return () => clearTimeout(id);
    // заголовок берём на момент открытия, язык здесь не меняется
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav, startRoute]);

  function setMode(mode) {
    setRoute((r) => (r && r.mode !== mode ? { ...r, mode, rerouted: null, loading: true } : r));
  }

  function endRoute() {
    setNavMode(null);
    setRoute(null);
    onNavEnd?.();
  }

  // ── пошаговая навигация ──
  // "live" — по GPS (человек в Оше), "demo" — стрелка сама едет по маршруту
  function startNav(kind) {
    primeSpeech();
    setNavMode(kind);
  }

  // сошли с пути — Navigator проложил новый маршрут от текущей точки до оставшихся остановок
  function onReroute(data, from, restStops) {
    setRoute((r) => (r ? { ...r, start: from, rerouted: from, startIsMe: true, stops: restStops, data, loading: false } : r));
  }

  function stopNav() {
    setNavMode(null);
    // обратно к обзору маршрута целиком
    const coords = routeRef.current?.data?.coords;
    // карточка маршрута за это время вернулась на экран; ушли с вкладки — карты уже нет, mapRef пуст
    setTimeout(() => {
      const map = mapRef.current;
      if (!map) return;
      map.getSource("route")?.setData(routeLine(routeRef.current)); // навигатор оставил только непройденный кусок
      if (navMode === "demo") map.getSource("me")?.setData(fc(userPos.current ? [point(userPos.current[0], userPos.current[1], {})] : []));
      if (coords?.length > 1) fitRoute(coords);
    }, 650);
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setLocateError(true);
      return;
    }
    setLocating(true);
    setLocateError(false);
    // уже следим — просто возвращаем карту к точке
    if (watchId.current != null && userPos.current) {
      setLocating(false);
      mapRef.current?.flyTo({ center: userPos.current, zoom: 16 });
      return;
    }
    let first = true;
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current); // нажали ещё раз, пока ждали первую точку
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        userPos.current = [longitude, latitude];
        setMe([longitude, latitude]);
        const map = mapRef.current;
        map?.getSource("me")?.setData(fc([point(longitude, latitude, {})]));
        if (first) {
          first = false;
          setLocating(false);
          map?.flyTo({ center: [longitude, latitude], zoom: 16 });
        }
      },
      () => {
        if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
        setLocating(false);
        setLocateError(true);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
    );
  }

  function distLabel(lat, lng) {
    if (!me) return null;
    const m = distanceM(me, [lng, lat]);
    const d = m < 1000 ? t("map.m", { n: Math.round(m / 10) * 10 }) : t("map.km", { n: (m / 1000).toFixed(1) });
    return m > 15000 ? d : `${d} · ${t("map.walk", { n: walkMinutes(m) })}`;
  }

  function openPlace(p) {
    setPicked(p);
    setSearchOpen(false);
    setQuery("");
    mapRef.current?.flyTo({ center: [p.lng, p.lat], zoom: Math.max(mapRef.current.getZoom(), 16), offset: SHEET_OFFSET, duration: 600 });
  }

  function openTour(raw) {
    setSearchOpen(false);
    setQuery("");
    mapRef.current?.flyTo({ center: [raw.lng, raw.lat], zoom: Math.max(mapRef.current.getZoom(), 15), duration: 600 });
    onOpenRef.current(raw);
  }

  // список под поиском: сначала туры (их ищут чаще всего), потом места — ближайшие сверху.
  // Пустой запрос — подсказки «что посмотреть»: туры в черте Оша.
  const q = query.trim().toLowerCase();
  const { tourHits, placeHits } = useMemo(() => {
    const showTours = cat === "all" || cat === "tours";
    const inOsh = (raw) => raw.lat != null && raw.lng != null && distanceM(CENTER, [raw.lng, raw.lat]) < 15000;
    if (!q) return { tourHits: showTours ? items.filter(inOsh).slice(0, 5) : [], placeHits: [] };
    const tourHits = showTours
      ? items
          .filter((raw) => {
            if (!inOsh(raw)) return false;
            const e = loc(raw);
            return `${e.title} ${e.place} ${raw.title} ${raw.place} ${raw.en?.title || ""}`.toLowerCase().includes(q);
          })
          .slice(0, 3)
      : [];
    const list =
      cat === "tours"
        ? []
        : PLACES.filter(
            (p) => inCat(p, cat, saved) && placeMatches(p, q, t(`map.cat.${p.cat}`)),
          );
    if (me) list.sort((a, b) => distanceM(me, [a.lng, a.lat]) - distanceM(me, [b.lng, b.lat]));
    return { tourHits, placeHits: list.slice(0, 40) };
  }, [q, cat, saved, me, t, items, loc]);
  const streets = useStreets(cat === "all" ? q : "");

  function openStreet(st) {
    setSearchOpen(false);
    setQuery("");
    mapRef.current?.flyTo({ center: [st.lng, st.lat], zoom: 16.5, duration: 600 });
  }
  const tourCat = CAT.tours;
  const listPlaces = useMemo(() => (listOn ? nearPlaces(PLACES, cat, me || CENTER, saved) : []), [listOn, cat, saved, me]);
  const group = MAP_GROUPS.find((g) => g.id === cat || CAT_GROUPS[g.id]?.includes(cat));
  const savedCount = useMemo(() => savedPlaces(saved, PLACES).length, [saved]);
  const routeTo = (p) => startRoute([{ lng: p.lng, lat: p.lat, label: placeName(p) }], t("map.nav.title"));

  if (navMode && route?.data) {
    return (
      <div className="map-wrap" ref={wrapRef}>
        <div ref={ref} className="map-canvas" />
        <Navigator mapRef={mapRef} route={route} demo={navMode === "demo"} onReroute={onReroute} onExit={stopNav} />
      </div>
    );
  }

  return (
    <div className="map-wrap" ref={wrapRef}>
      <div ref={ref} className="map-canvas" />

      {/* во время маршрута поиск убираем: карте нужно место */}
      {!route && <div className="map-search-bar">
        <div className="search map-search-input">
          <Search size={18} color="var(--muted-2)" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || !q) return;
              if (tourHits[0]) openTour(tourHits[0]);
              else if (placeHits[0]) openPlace(placeHits[0]);
            }}
            placeholder={t("map.search")}
            enterKeyHint="search"
          />
          {query && (
            <button type="button" className="map-search-clear" onClick={() => setQuery("")} aria-label={t("map.poi.close")}>
              <X size={16} />
            </button>
          )}
        </div>
        {searchOpen && (q || tourHits.length > 0) && (
          <ul className="map-results card">
            {!q && <li className="map-results-label">{t("map.ideas")}</li>}
            {tourHits.map((raw) => {
              const e = loc(raw);
              return (
                <li key={raw.id}>
                  <button type="button" onClick={() => openTour(raw)}>
                    <span className="map-sheet-icon is-sm" style={{ background: tourCat.color }}>
                      <tourCat.Icon size={14} color="#fff" />
                    </span>
                    <span className="map-result-text">
                      <b>{e.title}</b>
                      <small>
                        {e.type || e.place}
                        {me && ` · ${distLabel(raw.lat, raw.lng)}`}
                      </small>
                    </span>
                  </button>
                </li>
              );
            })}
            {q && tourHits.length === 0 && placeHits.length === 0 && streets.length === 0 && <li className="map-results-empty">{t("common.nothing")}</li>}
            {placeHits.map((p) => {
              const c = CAT[p.cat];
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => openPlace(p)}>
                    <span className="map-sheet-icon is-sm" style={{ background: c.color }}>
                      <c.Icon size={14} color="#fff" />
                    </span>
                    <span className="map-result-text">
                      <b>{placeName(p)}</b>
                      <small>
                        {t(`map.cat.${p.cat}`)}
                        {me && ` · ${distLabel(p.lat, p.lng)}`}
                      </small>
                    </span>
                  </button>
                </li>
              );
            })}
            {streets.map((st) => (
              <li key={st.id}>
                <button type="button" onClick={() => openStreet(st)}>
                  <span className="map-sheet-icon is-sm" style={{ background: "var(--muted)" }}>
                    <MapPin size={14} color="#fff" />
                  </span>
                  <span className="map-result-text">
                    <b>{st.name}</b>
                    {st.sub && <small>{st.sub}</small>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="map-chips" role="group" aria-label={t("map.filters")}>
          {MAP_GROUPS.map((g) => (
            <button key={g.id} type="button" aria-pressed={group === g} className={`map-chip ${group === g ? "is-on" : ""}`} onClick={() => pickCat(group === g ? "all" : g.id)}>
              {/* тёмно-синий значок культуры на тёмном фоне не виден — тогда цвет текста */}
              <g.Icon size={14} color={group === g || g.color === C_CULTURE ? "currentColor" : g.color} />
              {t(`map.cat.${g.id}`)}
              {g.id === "saved" && savedCount > 0 && ` ${savedCount}`}
            </button>
          ))}
        </div>
        {CAT_GROUPS[group?.id] && (
          <div className="map-chips" role="group" aria-label={t(`map.cat.${group.id}`)}>
            {[group.id, ...CAT_GROUPS[group.id]].map((id) => (
              <button key={id} type="button" aria-pressed={cat === id} className={`map-chip ${cat === id ? "is-on" : ""}`} onClick={() => pickCat(id)}>
                {t(id === group.id ? "map.cat.all" : `map.cat.${id}`)}
              </button>
            ))}
          </div>
        )}
        {(failed || !ready) && (
          <div className="map-status" role="status">
            {failed ? (
              <>
                <span>{t("map.failedTitle")}</span>
                <button type="button" onClick={retry}>
                  <RotateCw size={14} /> {t("status.retry")}
                </button>
              </>
            ) : (
              <>
                <i className="map-status-dot" /> {t("map.loading")}
              </>
            )}
          </div>
        )}
      </div>}

      {!route && cat !== "tours" && (
        <button type="button" className="map-chip map-list-btn" onClick={() => setList(true)}>
          <List size={16} /> {t("map.near")}
        </button>
      )}

      <button className="icon-btn map-locate-btn" onClick={locateMe} aria-label={t("map.locate")} disabled={locating}>
        <Navigation size={18} color={locating ? "var(--muted-2)" : "var(--terracotta)"} />
      </button>

      <NearbyLayer
        mapRef={mapRef}
        ready={ready}
        me={me}
        onLocate={locateMe}
        locateError={locateError}
        otherSheet={Boolean(picked || route || listOn)}
        onClaim={() => (setPicked(null), setList(false))}
        onRoute={(p) => startRoute([{ lng: p.lng, lat: p.lat, label: p.name || t("near.anon") }], t("near.walkTo"))}
      />

      <AnimatePresence>
        {route && <RouteSheet key="route" route={route} mapReady={ready} setMode={setMode} onStart={startNav} onClose={endRoute} />}
        {picked && !route && (
          <PlaceSheet
            key={picked.id}
            place={picked}
            name={placeName(picked)}
            dist={distLabel(picked.lat, picked.lng)}
            saved={saved.has(savedPlaceId(picked))}
            onToggleSave={() => onToggleSave(savedPlaceId(picked))}
            been={saved.has(beenId(picked))}
            onCheckIn={() => onToggleSave(beenId(picked))}
            onRoute={() => routeTo(picked)}
            onClose={closePicked}
          />
        )}
        {listOn && (
          <PlaceList
            key="list"
            cat={cat}
            places={listPlaces}
            placeName={placeName}
            distOf={(p) => distLabel(p.lat, p.lng)}
            onPick={openPlace}
            onRoute={routeTo}
            onClose={closeList}
          />
        )}
        {locateError && (
          <motion.div key="locate" className="map-locate-toast" {...SHEET}>
            {t("map.locateError")}
          </motion.div>
        )}
        {!failed && count === 0 && cat !== "saved" && !(searchOpen && q) && (
          <motion.div key="nothing" className="map-locate-toast is-top" {...SHEET}>
            {t("common.nothing")}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
