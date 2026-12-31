// Карта на MapLibre + бесплатные векторные тайлы OpenFreeMap (без ключа и лимитов).
// Движок и стиль — useMapLibre.js (грузятся отдельно: поиск и список мест работают сразу),
// карточки снизу — MapSheets.jsx. Места города (кафе, музеи, мечети…) — из OpenStreetMap, places.js.
// Город один на всю жизнь экрана: сменился — App пересоздаёт карту (key={city.id}).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { AnimatePresence, motion } from "motion/react";
import { List, MapPin, Navigation, RotateCw, Route, Search, X } from "lucide-react";
import { cityOfPlace, usePlaces, usePlacesState } from "./places";
import { defaultMode, isInTown, isNearCity, mapCenter } from "./cities";
import { CityButton } from "./CityPick.jsx";
import { SHEET } from "./components/shared";
import { C_CULTURE, CAT, MAP_GROUPS, styleFont } from "./mapStyle";
import { fallbackOf } from "./i18n";
import { fetchRoute, getPosition } from "./routing";
import { primeSpeech } from "./navigation";
import { PIN_FADE_MS, STOP_RADIUS, routePoints, stopColor } from "./route-focus";
import { OWN_WAIT_MS, addStop, withStops } from "./own-route";
import { Navigator } from "./Navigator";
import { NearbyLayer } from "./NearbyLayer.jsx";
import { PlaceList, PlaceSheet, RouteSheet } from "./MapSheets.jsx";
import { useContent } from "./content-context";
import { useSettings } from "./settings-context";
import { useBackClose } from "./useBackClose.js";
import { distanceM, walkMinutes } from "./twogis";
import { CAT_GROUPS, beenId, inCat, nearPlaces, savedPlaceId, savedPlaces } from "./place-card";
import { placeMatches, useStreets } from "./place-search";
import { trackUse } from "./track";
import { boundsOf, fc, point, useMapLibre } from "./useMapLibre";
import "./OshMap.css";

// ── большая карта: туры + важные места ──────────────────────────

// где была камера в прошлый раз ({ center, zoom }) и в каком городе
let camera = { city: null, memo: {} };
function exploreOpts(city) {
  if (camera.city !== city.id) camera = { city: city.id, memo: {} };
  return { center: mapCenter(city), zoom: city.zoom, maxZoom: 19, minZoom: 6, memo: camera.memo };
}

// линия маршрута и номера остановок для источников карты
function routeLine(r) {
  const coords = r?.data?.coords;
  if (!coords || coords.length < 2) return fc([]);
  return fc([{ type: "Feature", geometry: { type: "LineString", coordinates: coords }, properties: { approx: Boolean(r.data.approx) } }]);
}
const routeStops = (r) => fc(routePoints(r).map(({ lng, lat, ...props }) => point(lng, lat, props)));
// слои меток и чем они гаснут
const PIN_LAYERS = {
  places: ["icon-opacity", "text-opacity"],
  tours: ["icon-opacity", "text-opacity"],
  clusters: ["circle-opacity", "circle-stroke-opacity"],
  "clusters-n": ["text-opacity"],
};
// маршрут на карте — метки мест и туров плавно гаснут и освобождают место подписям улиц; закрыли — возвращаются
function showPins(map, on, ms = PIN_FADE_MS) {
  if (!map.getLayer("places")) return;
  clearTimeout(map.__oshPins);
  const fade = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms;
  const each = (fn) => Object.keys(PIN_LAYERS).forEach((id) => map.getLayer(id) && fn(id));
  if (on) each((id) => map.setLayoutProperty(id, "visibility", "visible"));
  each((id) => {
    for (const prop of PIN_LAYERS[id]) {
      map.setPaintProperty(id, `${prop}-transition`, { duration: fade });
      map.setPaintProperty(id, prop, on ? 1 : 0);
    }
  });
  // ушли с карты раньше, чем метки погасли, — у закрытой карты стиля уже нет
  if (!on) map.__oshPins = setTimeout(() => map.style && each((id) => map.setLayoutProperty(id, "visibility", "none")), fade);
}
const SINGLE = ["!", ["has", "point_count"]]; // метка, а не кружок с числом
const SHEET_OFFSET = [0, -110]; // место — выше середины: снизу его карточка
const SLOW_LIST_MS = 1500; // карта грузится дольше — показываем список мест
// выбранное место — крупной меткой; обычную под ней прячем
function showPicked(map, p, label) {
  map.getSource("picked")?.setData(fc(p ? [point(p.lng, p.lat, { icon: `pin-${p.cat}`, label })] : []));
  if (map.getLayer("places")) map.setFilter("places", p ? ["all", SINGLE, ["!=", ["get", "id"], p.id]] : SINGLE);
}

// nav — маршрут дня из вкладки «Маршрут»: { stops: [{ lng, lat, label }] }; onNavEnd — его закрыли
const NONE = new Set();
const NO_CITIES = [];

// onShown(true) — карта нарисована или не загрузилась: козла можно убирать.
// placeId — открыть сразу карточку места (ссылка «поделиться», «Избранное»), onPlaceShown — открыли; saved / onToggleSave — избранное
export function ExploreMap({ items, onOpen, nav, onNavEnd, placeId, onPlaceShown, start, startSearch = false, saved = NONE, onToggleSave, onShown }) {
  const { t, loc, lang, setCity } = useSettings();
  const { city, cities, allCities } = useContent();
  const [options] = useState(() => exploreOpts(city));
  const CENTER = useMemo(() => [city.lng, city.lat], [city.lng, city.lat]);
  const { list: PLACES, loading: placesLoading, failed: placesFailed, retry: retryPlaces } = usePlacesState(useMemo(() => [city], [city]));
  const ref = useRef(null);
  const wrapRef = useRef(null);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState(start === "tours" ? "tours" : "all"); // «На карте» в списке туров — сразу одни туры
  const [picked, setPicked] = useState(() => PLACES.find((p) => p.id === placeId) || null);
  const [list, setList] = useState(false); // список «рядом»
  // системная «назад» закрывает карточку места, а не уводит с карты
  const closePicked = useBackClose(Boolean(picked), () => setPicked(null));
  const pickedRef = useRef(picked);
  // ссылка на место: список мог докачаться позже, а само место — оказаться в другом городе
  const [linked, setLinked] = useState(!placeId || Boolean(picked));
  const everywhere = usePlaces(linked ? NO_CITIES : cities);
  if (!linked) {
    const p = PLACES.find((x) => x.id === placeId);
    if (p) {
      setLinked(true);
      setPicked(p);
    }
  }
  useEffect(() => {
    const home = !linked && everywhere.length > 0 && cityOfPlace(cities, placeId);
    if (home && home !== city.id) setCity(home);
  }, [linked, everywhere, placeId, cities, city.id, setCity]);
  // показали — забываем ссылку: иначе она вернёт сюда из любого другого города
  useEffect(() => {
    if (linked && placeId) onPlaceShown?.();
  }, [linked, placeId, onPlaceShown]);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState(false);
  const [me, setMe] = useState(null); // [lng, lat] — для расстояний
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef(null);
  useEffect(() => {
    if (startSearch) searchInput.current?.focus(); // с главной по строке поиска: карта открылась — курсор сразу в поле
  }, [startSearch]);
  const userPos = useRef(null);
  const watchId = useRef(null);
  useEffect(() => () => watchId.current != null && navigator.geolocation?.clearWatch(watchId.current), []);
  // активный маршрут: { title, stops, start, startIsMe, note, mode, ready, data, loading }
  // build — «свой маршрут»: точки ставит сам человек, метки на карте остаются
  // ready — точка старта уже выбрана (ждём геолокацию), только тогда прокладываем
  const [route, setRoute] = useState(null);
  const routeRef = useRef(null);
  // пошаговое ведение: null | "live" | "demo"
  const [navMode, setNavMode] = useState(null);
  const navModeRef = useRef(null);
  const viewBefore = useRef(null); // где была карта до маршрута — туда и вернёмся
  useEffect(() => {
    routeRef.current = route;
    navModeRef.current = navMode;
    pickedRef.current = picked;
  });
  const ownStops = useRef([]); // закрыли «свой маршрут» случайно — точки не пропадают
  const addPointRef = useRef(null);
  useEffect(() => {
    addPointRef.current = (s) => setRoute((r) => (r?.build ? withStops(r, addStop(r.stops, s.free ? { ...s, label: t("map.own.point") } : s)) : r));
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
  const placesRef = useRef(PLACES);
  useEffect(() => {
    onOpenRef.current = onOpen;
    itemsRef.current = items;
    placesRef.current = PLACES;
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
  }, [items, PLACES, query, cat, saved, loc, t, placeName]);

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

    // издалека места собираются в кружки с числом, вблизи — обычные метки
    map.addSource("places", { type: "geojson", data: fc(dataRef.current.placeFeatures), cluster: true, clusterMaxZoom: 12, clusterRadius: 46 });
    map.addSource("tours", { type: "geojson", data: fc(dataRef.current.tourFeatures) });
    map.addSource("me", { type: "geojson", data: fc(userPos.current ? [point(userPos.current[0], userPos.current[1], {})] : []) });

    map.addLayer({
      id: "places",
      type: "symbol",
      source: "places",
      filter: SINGLE,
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
      id: "clusters",
      type: "circle",
      source: "places",
      filter: ["has", "point_count"],
      paint: { "circle-radius": ["step", ["get", "point_count"], 16, 25, 20, 100, 25], "circle-color": dark ? "#EDE7DD" : "#1E2638", "circle-stroke-color": halo, "circle-stroke-width": 2.5 },
    });
    map.addLayer({
      id: "clusters-n",
      type: "symbol",
      source: "places",
      filter: ["has", "point_count"],
      layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": font, "text-size": 13, "text-allow-overlap": true },
      paint: { "text-color": halo },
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
      paint: { "circle-radius": STOP_RADIUS, "circle-color": stopColor("#D4532B", "#1E2638"), "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 2.5 },
    });
    map.addLayer({
      id: "route-stops-num",
      type: "symbol",
      source: "route-stops",
      layout: { "text-field": ["get", "n"], "text-font": font, "text-size": 12, "text-allow-overlap": true },
      paint: { "text-color": "#FFFFFF" },
    });
    map.addLayer({
      id: "route-stops-name",
      type: "symbol",
      source: "route-stops",
      layout: { "text-field": ["get", "label"], "text-font": font, "text-size": 13, "text-offset": [0, 1.5], "text-anchor": "top", "text-max-width": 10 },
      paint: { "text-color": text, "text-halo-color": halo, "text-halo-width": 1.8 },
    });
    if (r && (!r.build || navModeRef.current)) showPins(map, false, 0); // тему или язык сменили, пока открыт маршрут

    // обработчики вешаем один раз на карту (слои с этими id появляются после каждой смены стиля)
    if (!map.__oshHandlers) {
      map.__oshHandlers = true;
      // тап по пустой карте закрывает поиск и карточку места (тап по метке её тут же откроет снова)
      map.on("click", (ev) => {
        setSearchOpen(false);
        if (routeRef.current && (!routeRef.current.build || navModeRef.current)) return;
        const hit = map.queryRenderedFeatures(ev.point, { layers: ["route-stops", "tours", "clusters", "places"].filter((l) => map.getLayer(l)) });
        // кружок с числом — подъезжаем ближе, пока он не распадётся на места
        if (hit[0]?.layer.id === "clusters") {
          const center = hit[0].geometry.coordinates;
          map.getSource("places").getClusterExpansionZoom(hit[0].properties.cluster_id).then((zoom) => map.easeTo({ center, zoom: zoom + 0.5, duration: 500 }), () => {});
          return;
        }
        if (routeRef.current) {
          // «свой маршрут»: место, тур или пустая карта — новая точка; уже поставленную не трогаем
          const f = hit[0];
          if (f?.layer.id === "route-stops") return;
          const [lng, lat] = f ? f.geometry.coordinates : [ev.lngLat.lng, ev.lngLat.lat];
          addPointRef.current(f ? { lng, lat, label: f.properties.label } : { lng, lat, free: true });
          return;
        }
        if (hit.length) return;
        setPicked(null);
        setList(false);
      });
      map.on("dragstart", () => setSearchOpen(false));
      map.on("click", "tours", (ev) => {
        if (routeRef.current) return; // метка ещё гаснет
        const id = ev.features?.[0]?.properties?.id;
        const raw = itemsRef.current.find((x) => String(x.id) === String(id));
        if (raw) onOpenRef.current(raw);
      });
      map.on("click", "places", (ev) => {
        if (routeRef.current) return;
        const id = ev.features?.[0]?.properties?.id;
        const p = placesRef.current.find((x) => x.id === id);
        if (!p) return;
        setPicked(p);
        map.easeTo({ center: [p.lng, p.lat], offset: SHEET_OFFSET, duration: 400 });
      });
      for (const layer of ["tours", "clusters", "places"]) {
        map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
      }
    }
  }, []);

  const { mapRef, failed, ready, retry } = useMapLibre(ref, options, onStyle);
  useEffect(() => {
    if (failed) onShown?.(true);
    const map = mapRef.current;
    if (!ready || !map) return undefined;
    const shown = () => onShown?.(true);
    map.once("idle", shown);
    return () => map.off("idle", shown);
  }, [ready, failed, mapRef, onShown]);

  // место выбрали из списка, пока карта грузилась (или пришли по ссылке), — показываем его, как только она готова
  useEffect(() => {
    const p = pickedRef.current;
    if (ready && p) mapRef.current?.easeTo({ center: [p.lng, p.lat], zoom: 16, offset: SHEET_OFFSET, duration: 0 });
  }, [ready, linked, mapRef]);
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
      // в кадр — только туры в черте города: походы на Памир и Иссык-Куль утащили бы карту на всю страну
      id === "tours"
        ? items.filter((x) => x.lat != null && isInTown(city, [x.lng, x.lat])).map((x) => [x.lng, x.lat])
        : PLACES.filter((p) => inCat(p, id, saved)).map((p) => [p.lng, p.lat]);
    if (pts.length === 0) return;
    map.fitBounds(boundsOf(pts), { padding: { top: 150, bottom: id === "tours" ? 140 : 380, left: 40, right: 40 }, maxZoom: 16, duration: 600 });
  }

  // ── маршрут внутри приложения ──
  // Старт: где человек сейчас (если он в этом городе). Иначе для одной цели — центр города,
  // а маршрут дня — просто от первой остановки.
  const startRoute = useCallback(
    async (stops, title) => {
      setPicked(null);
      const map = mapRef.current;
      if (map && !routeRef.current) viewBefore.current = { center: map.getCenter(), zoom: map.getZoom() };
      const mode = routeRef.current?.mode || defaultMode(city);
      setRoute({ title, stops, start: null, startIsMe: false, note: null, mode, ready: false, data: null, loading: true });
      const me = await getPosition();
      if (me) {
        userPos.current = me;
        mapRef.current?.getSource("me")?.setData(fc([point(me[0], me[1], {})]));
      }
      const near = Boolean(me) && isNearCity(city, me);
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
    [mapRef, CENTER, city],
  );

  // старт выбран / сменились точки или способ — прокладываем заново
  const routeKey = route?.ready ? JSON.stringify([route.start, route.stops.map((s) => [s.lng, s.lat]), route.mode, route.tries]) : "";
  useEffect(() => {
    const r = routeRef.current;
    if (!routeKey || !r) return undefined;
    if (r.rerouted && r.rerouted === r.start) return undefined; // навигатор уже проложил этот путь сам
    const pts = [...(r.start ? [r.start] : []), ...r.stops.map((s) => [s.lng, s.lat])];
    const ctrl = new AbortController();
    const load = () =>
      fetchRoute(pts, r.mode, ctrl.signal)
        .then((data) => {
          if (ctrl.signal.aborted) return;
          if (!data.approx) trackUse("route_build", city.id, r.build ? "own" : r.title); // свой маршрут — один раз, а не на каждую точку
          setRoute((x) => (x ? { ...x, data, loading: false } : x));
        })
        .catch(() => {});
    const id = setTimeout(load, r.build ? OWN_WAIT_MS : 0);
    return () => (clearTimeout(id), ctrl.abort());
  }, [routeKey, city.id]);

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
  const stops = route?.stops;
  const pinsHidden = Boolean(route) && (!route.build || Boolean(navMode));
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const r = routeRef.current;
    map.getSource("route")?.setData(routeLine(r));
    map.getSource("route-stops")?.setData(routeStops(r));
    const coords = routeData?.coords;
    // в навигации камерой управляет Navigator — весь маршрут в кадр не показываем
    // в «своём маршруте» карту двигает сам человек
    if (coords?.length > 1 && !navModeRef.current && !r?.build) fitRoute(coords);
  }, [routeData, stops, ready, mapRef, fitRoute]);

  // маршрут дня пришёл из вкладки «Маршрут»
  useEffect(() => {
    if (!nav?.stops?.length) return undefined;
    // старт — не прямо в эффекте, а следующим тиком (без лишнего каскада рендеров)
    const id = setTimeout(() => startRoute(nav.stops, t("map.nav.dayTitle")), 0);
    return () => clearTimeout(id);
    // заголовок берём на момент открытия, язык здесь не меняется
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav, startRoute]);

  useEffect(() => {
    if (ready && mapRef.current) showPins(mapRef.current, !pinsHidden);
  }, [pinsHidden, ready, mapRef]);

  // «свой маршрут»: старт — от человека, если он в этом городе, иначе — от первой точки
  async function startOwn() {
    setPicked(null);
    setList(false);
    setSearchOpen(false);
    const build = {};
    setRoute({ title: t("map.own"), stops: ownStops.current, start: null, startIsMe: false, note: null, mode: defaultMode(city), ready: true, data: null, loading: ownStops.current.length > 1, build });
    const pos = await getPosition();
    if (!pos) return;
    userPos.current = pos;
    mapRef.current?.getSource("me")?.setData(fc([point(pos[0], pos[1], {})]));
    // пока ждали геолокацию, маршрут могли закрыть, открыть заново или уже начать
    if (isNearCity(city, pos) && !navModeRef.current) setRoute((r) => (r?.build === build ? { ...r, start: pos, startIsMe: true, loading: r.stops.length > 0 } : r));
  }

  function setMode(mode) {
    setRoute((r) => (r && r.mode !== mode ? { ...r, mode, rerouted: null, loading: true } : r));
  }

  function endRoute() {
    if (route?.build) ownStops.current = route.stops;
    setNavMode(null);
    setRoute(null);
    if (viewBefore.current) mapRef.current?.easeTo({ ...viewBefore.current, pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 600 });
    viewBefore.current = null;
    onNavEnd?.();
  }

  // ── пошаговая навигация ──
  // "live" — по GPS (человек в этом городе), "demo" — стрелка сама едет по маршруту
  const retryRoute = () => setRoute((r) => (r ? { ...r, rerouted: null, tries: (r.tries || 0) + 1, loading: true } : r));
  function startNav(kind) {
    primeSpeech();
    if (kind === "live") viewBefore.current = null; // человек ушёл с места — старый вид уже ни к чему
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
  // Пустой запрос — подсказки «что посмотреть»: туры в черте города.
  const q = query.trim().toLowerCase();
  const { tourHits, placeHits } = useMemo(() => {
    const showTours = cat === "all" || cat === "tours";
    const inTown = (raw) => raw.lat != null && raw.lng != null && isInTown(city, [raw.lng, raw.lat]);
    if (!q) return { tourHits: showTours ? items.filter(inTown).slice(0, 5) : [], placeHits: [] };
    const tourHits = showTours
      ? items
          .filter((raw) => {
            if (raw.lat == null || raw.lng == null) return false;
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
  }, [q, cat, saved, me, t, items, loc, PLACES, city]);
  const { streets, streetsOff, streetsNone } = useStreets(cat === "all" ? q : "", city, allCities);
  const foundNothing = streetsNone && !tourHits.length && !placeHits.length && !placesLoading && !placesFailed;
  useEffect(() => {
    if (foundNothing) trackUse("search_empty", city.id);
  }, [foundNothing, city.id]);

  function openStreet(st) {
    setSearchOpen(false);
    setQuery("");
    mapRef.current?.flyTo({ center: [st.lng, st.lat], zoom: 16.5, duration: 600 });
  }
  const noPlaces = placesFailed && cat !== "tours";
  const tourCat = CAT.tours;
  const listPlaces = useMemo(() => (listOn ? nearPlaces(PLACES, cat, me || CENTER, saved) : []), [listOn, cat, saved, me, PLACES, CENTER]);
  const group = MAP_GROUPS.find((g) => g.id === cat || CAT_GROUPS[g.id]?.includes(cat));
  const savedCount = useMemo(() => savedPlaces(saved, PLACES).length, [saved, PLACES]);
  const routeTo = (p) => startRoute([{ lng: p.lng, lat: p.lat, label: placeName(p) }], t("map.nav.title"));

  if (navMode && route?.data) {
    return (
      <div className="map-wrap is-route" ref={wrapRef}>
        <div ref={ref} className="map-canvas" />
        <Navigator mapRef={mapRef} route={route} demo={navMode === "demo"} onReroute={onReroute} onExit={stopNav} />
      </div>
    );
  }

  return (
    <div className={`map-wrap ${route ? "is-route" : ""} ${route?.build ? "is-own" : ""}`} ref={wrapRef}>
      <div ref={ref} className="map-canvas" />

      {/* во время маршрута поиск убираем: карте нужно место */}
      {!route && <div className="map-search-bar">
        <div className="search map-search-input">
          <CityButton />
          <Search size={18} color="var(--muted-2)" />
          <input
            ref={searchInput}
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
            {q && tourHits.length === 0 && placeHits.length === 0 && streets.length === 0 && !(streetsOff && !placesFailed && !placesLoading) && <li className="map-results-empty">{t(placesFailed ? "map.placesError" : placesLoading ? "map.loading" : "common.nothing")}</li>}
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
            {streetsOff && <li className="map-results-empty">{t("map.streetsOff")}</li>}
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
        {(failed || !ready || noPlaces) && (
          <div className="map-status" role="status">
            {failed || noPlaces ? (
              <>
                <span>{t(failed ? "map.failedTitle" : "map.placesError")}</span>
                <button type="button" onClick={() => (failed && retry(), placesFailed && retryPlaces())}>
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

      {!route && (
        <div className="map-bottom-btns">
          {cat !== "tours" && (
            <button type="button" className="map-chip" onClick={() => setList(true)}>
              <List size={16} /> {t("map.near")}
            </button>
          )}
          <button type="button" className="map-chip" onClick={startOwn}>
            <Route size={16} /> {t("map.own")}
          </button>
        </div>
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
        {route && <RouteSheet key="route" route={route} mapReady={ready} setMode={setMode} setStops={(fn) => setRoute((r) => withStops(r, fn(r.stops)))} onRetry={retryRoute} onStart={startNav} onClose={endRoute} />}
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
        {!failed && !noPlaces && !placesLoading && count === 0 && cat !== "saved" && !(searchOpen && q) && (
          <motion.div key="nothing" className="map-locate-toast is-top" {...SHEET}>
            {t("common.nothing")}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
