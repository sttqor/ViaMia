// Карта города — как ExploreMap в src/OshMap.jsx: поиск с подсказками, чипы категорий (кадр на все места),
// метки со значками, карточка места (совет к случаю, часы, маршрут, 2ГИС, звонок, сайт), тур — сразу экран тура,
// маршрут от места и маршрут дня из «Маршрута» (/map?nav=1&ids=… или ?to=lat,lng&label=…), пошаговый навигатор.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams, usePathname } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { withTiming } from "react-native-reanimated";
import { Camera, GeoJSONSource, Layer, Map } from "@maplibre/maplibre-react-native";
import { ArrowDown, ArrowUp, Car, Footprints, List, Map as MapIcon, MapPin, Navigation, RotateCw, Route, Search, TriangleAlert, X } from "lucide-react-native";
import { cityOfPlace, usePlaces, usePlacesState } from "../../../../src/places";
import { defaultMode, isInTown, isNearCity, mapCenter } from "../../../../src/cities";
import { fallbackOf } from "../../../../src/i18n";
import { C_CULTURE, C_TOUR, CAT, MAP_GROUPS } from "../../../../src/mapStyle";
import { fetchRoute } from "../../../../src/routing";
import { PIN_FADE_MS, STOP_RADIUS, routePoints, stopColor } from "../../../../src/route-focus";
import { OWN_MAX, OWN_WAIT_MS, addStop, moveStop, removeStop, withStops } from "../../../../src/own-route";
import { distanceM, twoGisPlace, walkMinutes } from "../../../../src/twogis";
import { useSettings } from "../../../../src/settings-context";
import { useContent } from "../../../../src/content-context";
import { useAuth } from "../../../../src/auth-context";
import { useNearby } from "../../../../src/useNearby";
import { useNearbyChat } from "../../../../src/useNearbyChat";
import { CAT_GROUPS, beenId, inCat, nearPlaces, savedPlaceId, savedPlaces } from "../../../../src/place-card";
import { placeMatches, useStreets } from "../../../../src/place-search";
import { trackUse } from "../../../../src/track";
import { IconButton } from "../../../lib/ui";
import { useStore } from "../../../lib/store";
import { CityButton } from "../../../lib/CityPick";
import { CityTravel } from "../../../lib/CityTravel";
import { lastMapCity, setLastMapCity } from "../../../lib/shownCity";
import { PlaceList, PlaceSheet } from "../../../lib/map/PlaceSheets";
import { spring } from "../../../lib/motion";
import { FONT, H, RADIUS, useColors } from "../../../lib/theme";
import { useMapStyle } from "../../../lib/map/useMapStyle";
import { MapPins } from "../../../lib/map/pins";
import { getPosition, watchPosition } from "../../../lib/map/position";
import { useAboveTabBar } from "../../../lib/map/layout";
import { Navigator } from "../../../lib/map/Navigator";
import { NearbyButton, NearbyChatButton, NearbyMarkers, NearbySheet } from "../../../lib/map/Nearby";
import { EnterText, EnterView } from "../../../lib/Enter";

const SPRING = spring(320);
const NO_CITIES = [];
const NO_SAVED = new Set();
const SINGLE = ["!", ["has", "point_count"]]; // метка, а не кружок с числом
const LIVE_PATHS = ["/map", "/near-chat"]; // где нужны gps и «рядом»: в чате о встрече человека тоже должно быть видно
const PICK_PAD = { top: 0, bottom: 240, left: 0, right: 0 }; // место — выше середины: снизу его карточка
const NO_PAD = { top: 0, bottom: 0, left: 0, right: 0 };
const SLOW_LIST_MS = 1500; // карта грузится дольше — показываем список мест
const SLOW_FAIL_MS = 30000; // и ещё дольше — предлагаем «повторить»
const open2gis = (p) => Linking.openURL(twoGisPlace(p.lat, p.lng)).catch(() => {}); // нет браузера — просто ничего
const fc = (features) => ({ type: "FeatureCollection", features });
const point = (lng, lat, properties) => ({ type: "Feature", geometry: { type: "Point", coordinates: [lng, lat] }, properties });
const bbox = (pts) => [
  Math.min(...pts.map((p) => p[0])),
  Math.min(...pts.map((p) => p[1])),
  Math.max(...pts.map((p) => p[0])),
  Math.max(...pts.map((p) => p[1])),
];
const routeLine = (coords, approx) =>
  coords?.length > 1 ? fc([{ type: "Feature", geometry: { type: "LineString", coordinates: coords }, properties: { approx: Boolean(approx) } }]) : fc([]);
function fmtKm(m, locale, t) {
  const km = Math.max(0.1, m / 1000);
  return t("unit.km", { n: new Intl.NumberFormat(locale, { maximumFractionDigits: km < 10 ? 1 : 0 }).format(km) });
}

// карточки снизу: въезжают на 24 px пружиной (SHEET на сайте)
const sheetIn = () => {
  "worklet";
  return { initialValues: { opacity: 0, transform: [{ translateY: 24 }] }, animations: { opacity: withTiming(1, SPRING), transform: [{ translateY: withTiming(0, SPRING) }] } };
};
const sheetOut = () => {
  "worklet";
  return { initialValues: { opacity: 1, transform: [{ translateY: 0 }] }, animations: { opacity: withTiming(0, SPRING), transform: [{ translateY: withTiming(24, SPRING) }] } };
};
// город один на всю жизнь экрана: сменился — карта собирается заново
export default function MapScreen() {
  const { city } = useContent();
  return <CityMap key={city.id} />;
}

// за каким местом уже перешли в другой город: карта собирается заново, а сменили город сами — обратно не тянем
let followed = null;
function CityMap() {
  const { t, lang, loc, locale, fmtDuration, setCity } = useSettings();
  const { cityTours: allTours, byId, city, cities, allCities, cityName } = useContent();
  const CENTER = useMemo(() => [city.lng, city.lat], [city.lng, city.lat]);
  const { list: PLACES, loading: placesLoading, failed: placesFailed, retry: retryPlaces } = usePlacesState(useMemo(() => [city], [city]));
  const c = useColors();
  const above = useAboveTabBar();
  const sheetBottom = above(16);
  const params = useLocalSearchParams();
  const camera = useRef(null);
  const { height: winH } = useWindowDimensions();
  const { saved, toggleSave } = useStore();
  const [attempt, setAttempt] = useState(0);
  const { json, font, failed: styleFailed, theme } = useMapStyle(attempt);
  const [loaded, setLoaded] = useState(false);
  const [mapFailed, setMapFailed] = useState(false); // сама карта не открылась или грузится слишком долго
  const failed = !loaded && (styleFailed || mapFailed);
  const [from] = useState(() => lastMapCity() || city);
  const [arrived, setArrived] = useState(false); // козёл дошёл, карта открыта
  const [list, setList] = useState(false); // список «рядом»
  const [cat, setCat] = useState("all");
  const noPlaces = placesFailed && cat !== "tours";
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef(null);
  // с главной по строке поиска: карта открылась — курсор сразу в поле
  useEffect(() => {
    if (!params.search || !arrived) return;
    searchInput.current?.focus();
    router.setParams({ search: undefined });
  }, [params.search, arrived]);
  // «На карте» в списке туров — сразу одни туры
  useEffect(() => {
    if (!params.tours || !arrived) return;
    pickCat("tours");
    router.setParams({ tours: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.tours, arrived]);
  const [picked, setPicked] = useState(() => PLACES.find((p) => p.id === params.place) || null);
  const placesSource = useRef(null);
  const [me, setMe] = useState(null); // [lng, lat]
  const [demoPos, setDemoPos] = useState(null); // стрелка демо; в me не пишем — по нему «туристы рядом» видят человека
  const [meHeading, setMeHeading] = useState(null); // в навигации — стрелка по ходу
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState(false);
  // активный маршрут: { title, stops, start, startIsMe, note, mode, ready, data, loading }
  const [route, setRoute] = useState(null);
  const [navMode, setNavMode] = useState(null); // null | "live" | "demo"
  const [navLine, setNavLine] = useState(null); // остаток линии в навигации
  const [userMoved, setUserMoved] = useState(0);
  const routeRef = useRef(null);
  const routeH = useRef(260); // высота карточки маршрута
  const mapView = useRef(null);
  const viewBefore = useRef(null); // где была карта до маршрута — туда и вернёмся
  // маршрут на карте — метки гаснут (opacity), потом слой выключается и освобождает место подписям улиц
  // в «своём маршруте» (route.build) метки остаются: на них нажимают, чтобы поставить точку
  const own = Boolean(route?.build);
  const routing = Boolean(route) && (!own || Boolean(navMode));
  const ownStops = useRef([]); // закрыли «свой маршрут» случайно — точки не пропадают
  const [pinsOff, setPinsOff] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setPinsOff(routing), routing ? PIN_FADE_MS : 0);
    return () => clearTimeout(id);
  }, [routing]);
  const pinsLayout = { visibility: routing && pinsOff ? "none" : "visible" };
  const pinsPaint = { "icon-opacity": routing ? 0 : 1, "text-opacity": routing ? 0 : 1 };
  const stopWatch = useRef(null);
  const navModeRef = useRef(null);
  useEffect(() => {
    navModeRef.current = navMode;
    routeRef.current = route;
  });
  useEffect(() => () => stopWatch.current?.(), []);
  // связь медленная — не держим человека у пустой карты: список мест, потом «повторить»
  useEffect(() => {
    if (loaded) return undefined;
    const a = setTimeout(() => !routeRef.current && from.id === city.id && setList(true), SLOW_LIST_MS); // сменили город — ждать помогает козёл
    const b = setTimeout(() => setMapFailed(true), SLOW_FAIL_MS);
    return () => (clearTimeout(a), clearTimeout(b));
  }, [loaded, attempt, from.id, city.id]);
  const retry = () => (setMapFailed(false), setAttempt((n) => n + 1));
  // «туристы рядом» (src/useNearby.js): включил — виден, пока не выключишь
  const { user } = useAuth();
  const path = usePathname();
  const live = LIVE_PATHS.includes(path) || navMode === "live"; // вкладка остаётся живой и под другими экранами
  const { nearbyOn } = useContent().config;
  const near = useNearby(user?.id, me, live);
  const nearChat = useNearbyChat(user?.id, near.on);
  const [nearAskState, setNearAsk] = useState(false);
  const [nearWant, setNearWant] = useState(false); // ушёл на вход из «рядом» — вернулся вошедшим: сразу карточка
  const [nearGeoErr, setNearGeoErr] = useState(false);
  const [nearChecking, setNearChecking] = useState(false);
  const nearAsk = nearAskState || (nearWant && !!user);
  const [nearPick, setNearPick] = useState(null);
  const nearPerson = nearPick && near.here.find((p) => p.user_id === nearPick.user_id);
  const locateRef = useRef(null);
  const watchRef = useRef(null);
  const paused = useRef(false);
  useEffect(() => {
    if (!locateError) return;
    const id = setTimeout(() => setLocateError(false), 3000);
    return () => clearTimeout(id);
  }, [locateError]);

  const placeName = useCallback((p) => (fallbackOf(lang) === "ru" ? p.name : p.name_en || p.name) || t("map.poi.noName"), [lang, t]);

  // что видно с учётом чипа и поиска
  const q = query.trim().toLowerCase();
  const savedHere = cat === "saved" ? saved : NO_SAVED; // сердечко вне «Избранного» метки не меняет — источник не перезаливаем
  const { tourFeatures, placeFeatures, count } = useMemo(() => {
    const showTours = cat === "all" || cat === "tours";
    const tours = showTours
      ? allTours.filter((raw) => {
          if (raw.lat == null || raw.lng == null) return false;
          if (!q) return true;
          const e = loc(raw);
          return `${e.title} ${e.place} ${e.type} ${raw.title} ${raw.place}`.toLowerCase().includes(q);
        })
      : [];
    const places =
      cat === "tours"
        ? []
        : PLACES.filter((p) => inCat(p, cat, savedHere) && placeMatches(p, q, t(`map.cat.${p.cat}`)));
    return {
      tourFeatures: fc(tours.map((raw) => point(raw.lng, raw.lat, { id: raw.id, label: loc(raw).title }))),
      placeFeatures: fc(places.map((p) => point(p.lng, p.lat, { id: p.id, cat: p.cat, icon: `pin-${p.cat}`, prio: CAT[p.cat]?.prio ?? 9, label: placeName(p) }))),
      count: tours.length + places.length,
    };
  }, [allTours, PLACES, q, cat, savedHere, loc, t, placeName]);

  // список под поиском: сначала туры в черте города, потом места — ближайшие сверху; пусто — «что посмотреть»
  const { tourHits, placeHits } = useMemo(() => {
    const showTours = cat === "all" || cat === "tours";
    const inTown = (raw) => raw.lat != null && raw.lng != null && isInTown(city, [raw.lng, raw.lat]);
    if (!q) return { tourHits: showTours ? allTours.filter(inTown).slice(0, 5) : [], placeHits: [] };
    const tours = showTours
      ? allTours
          .filter((raw) => inTown(raw) && `${loc(raw).title} ${loc(raw).place} ${raw.title} ${raw.place} ${raw.en?.title || ""}`.toLowerCase().includes(q))
          .slice(0, 3)
      : [];
    const list = cat === "tours" ? [] : PLACES.filter((p) => inCat(p, cat, saved) && placeMatches(p, q, t(`map.cat.${p.cat}`)));
    if (me) list.sort((a, b) => distanceM(me, [a.lng, a.lat]) - distanceM(me, [b.lng, b.lat]));
    return { tourHits: tours, placeHits: list.slice(0, 40) };
  }, [q, cat, saved, me, t, allTours, loc, PLACES, city]);
  const { streets, streetsOff, streetsNone } = useStreets(cat === "all" ? q : "", city, allCities);
  const foundNothing = streetsNone && !tourHits.length && !placeHits.length && !placesLoading && !placesFailed;
  useEffect(() => {
    if (foundNothing) trackUse("search_empty", city.id);
  }, [foundNothing, city.id]);

  function distLabel(lat, lng) {
    if (!me) return null;
    const m = distanceM(me, [lng, lat]);
    const d = m < 1000 ? t("map.m", { n: Math.round(m / 10) * 10 }) : t("map.km", { n: (m / 1000).toFixed(1) });
    return m > 15000 ? d : `${d} · ${t("map.walk", { n: walkMinutes(m) })}`;
  }

  // выбрали категорию — все её места в кадре
  function pickCat(id) {
    setCat(id);
    setPicked(null);
    setList(id !== "all" && id !== "tours");
    if (id === "all") return;
    // в кадр — только туры в черте города: походы на Памир и Иссык-Куль утащили бы карту на всю страну
    const pts =
      id === "tours"
        ? allTours.filter((x) => x.lat != null && isInTown(city, [x.lng, x.lat])).map((x) => [x.lng, x.lat])
        : PLACES.filter((p) => inCat(p, id, saved)).map((p) => [p.lng, p.lat]);
    // одно место рамкой не покажешь: масштаб ушёл бы в предел
    if (pts.length === 1) camera.current?.flyTo({ center: pts[0], zoom: 16, padding: PICK_PAD, duration: 600 });
    else if (pts.length) camera.current?.fitBounds(bbox(pts), { padding: { top: 150, bottom: id === "tours" ? 140 : 380, left: 40, right: 40 }, duration: 600 });
  }

  const openTour = (raw) => {
    setSearchOpen(false);
    setQuery("");
    camera.current?.flyTo({ center: [raw.lng, raw.lat], zoom: 15, padding: NO_PAD, duration: 600 });
    router.push(`/tour/${encodeURIComponent(raw.id)}`);
  };
  const openPlace = useCallback((p) => {
    setPicked(p);
    setSearchOpen(false);
    setQuery("");
    camera.current?.flyTo({ center: [p.lng, p.lat], zoom: 16, padding: PICK_PAD, duration: 600 });
  }, []);
  // «Избранное» → место на карте (/map?place=ID): вкладка уже могла быть открыта
  const placeId = params.place;
  const isHere = !placeId || PLACES.some((x) => x.id === placeId);
  const everywhere = usePlaces(isHere ? NO_CITIES : cities);
  // место в другом городе — переходим туда, карта соберётся заново и откроет его
  useEffect(() => {
    const home = !isHere && everywhere.length > 0 && cityOfPlace(cities, placeId);
    if (!home || home === city.id || followed === placeId) return;
    followed = placeId;
    setCity(home);
  }, [isHere, everywhere, placeId, cities, city.id, setCity]);
  useEffect(() => {
    const p = placeId && loaded && PLACES.find((x) => x.id === placeId);
    if (!p) return undefined;
    const id = setTimeout(() => {
      followed = null;
      openPlace(p);
      router.setParams({ place: undefined });
    }, 0);
    return () => clearTimeout(id);
  }, [placeId, loaded, openPlace, PLACES]);

  // ── маршрут внутри приложения: старт — где человек (если в этом городе); иначе для одной цели — центр города
  const startRoute = useCallback(async (stops, title) => {
    setPicked(null);
    if (!routeRef.current) {
      viewBefore.current = null; // zoom ≤ 5 — карта ещё не загрузилась и показывает весь мир, туда не возвращаем
      // в then: пока карта не появилась, getViewState падает сразу, а не через отказ промиса
      Promise.resolve().then(() => mapView.current?.getViewState()).then((v) => v?.zoom > 5 && (viewBefore.current = { center: v.center, zoom: v.zoom })).catch(() => {});
    }
    const mode = routeRef.current?.mode || defaultMode(city);
    setRoute({ title, stops, start: null, startIsMe: false, note: null, mode, ready: false, data: null, loading: true });
    const pos = await getPosition();
    if (pos) setMe(pos);
    const near = Boolean(pos) && isNearCity(city, pos);
    let start = null;
    let note = null;
    if (near) start = pos;
    else if (stops.length === 1) {
      start = CENTER;
      note = pos ? "map.nav.fromCenter" : "map.nav.noGeo";
    }
    // пока ждали геолокацию, маршрут могли закрыть или начать другой
    setRoute((r) => (r && r.stops === stops ? { ...r, start, startIsMe: near, note, ready: true } : r));
  }, [CENTER, city]);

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

  // маршрут пришёл — весь в кадр (в навигации камерой управляет Navigator)
  const routeData = route?.data;
  const overview = useCallback((force) => {
    if (routeRef.current?.build && force !== true) return; // в «своём маршруте» карту двигает сам человек
    const coords = routeRef.current?.data?.coords;
    if (!(coords?.length > 1)) return;
    // весь маршрут — над карточкой, какой бы высоты она ни была
    const bottom = Math.min(sheetBottom + routeH.current + 40, winH - 200);
    camera.current?.fitBounds(bbox(coords), { padding: { top: 90, bottom, left: 56, right: 56 }, pitch: 0, bearing: 0, duration: 700 });
  }, [sheetBottom, winH]);
  useEffect(() => {
    if (routeData && !navMode) overview();
  }, [routeData, navMode, overview]);

  // маршрут дня из «Маршрута» или точка встречи из билета
  const navKey = `${params.nav || ""}|${params.ids || ""}|${params.to || ""}|${params.label || ""}`;
  useEffect(() => {
    let stops = [];
    if (params.nav && params.ids) {
      stops = String(params.ids)
        .split(",")
        .map((id) => byId(id))
        .filter((x) => x && x.lat != null && x.lng != null)
        .map((x) => ({ lng: x.lng, lat: x.lat, label: loc(x).title }));
    } else if (params.to) {
      const [lat, lng] = String(params.to).split(",").map(Number);
      if (Number.isFinite(lat) && Number.isFinite(lng)) stops = [{ lat, lng, label: String(params.label || "") }];
    }
    if (!stops.length) return undefined;
    const id = setTimeout(() => {
      startRoute(stops, t("map.nav.dayTitle"));
      // отработали: иначе после смены города карта снова открыла бы этот маршрут
      router.setParams({ nav: undefined, ids: undefined, to: undefined, label: undefined });
    }, 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- запускаем один раз на новый набор параметров
  }, [navKey]);

  // «свой маршрут»: старт — от человека, если он в этом городе, иначе — от первой точки
  const setStops = (fn) => setRoute((r) => (r ? withStops(r, fn(r.stops)) : r));
  const addPoint = (s) => setStops((x) => addStop(x, s));
  async function startOwn() {
    setPicked(null);
    setList(false);
    setSearchOpen(false);
    viewBefore.current = null;
    const build = {};
    setRoute({ title: t("map.own"), stops: ownStops.current, start: null, startIsMe: false, note: null, mode: defaultMode(city), ready: true, data: null, loading: ownStops.current.length > 1, build });
    const pos = await getPosition();
    if (!pos) return;
    setMe(pos);
    // пока ждали геолокацию, маршрут могли закрыть, открыть заново или уже начать
    if (isNearCity(city, pos)) setRoute((r) => (r?.build === build && !navModeRef.current ? { ...r, start: pos, startIsMe: true, loading: r.stops.length > 0 } : r));
  }
  function endRoute() {
    if (route?.build) ownStops.current = route.stops;
    setNavMode(null);
    setRoute(null);
    setNavLine(null);
    setMeHeading(null);
    if (viewBefore.current) camera.current?.easeTo({ ...viewBefore.current, pitch: 0, bearing: 0, padding: NO_PAD, duration: 600 });
    viewBefore.current = null;
  }
  const setMode = (mode) => setRoute((r) => (r && r.mode !== mode ? { ...r, mode, rerouted: null, loading: true } : r));
  const onReroute = (data, from, restStops) => setRoute((r) => (r ? { ...r, start: from, rerouted: from, startIsMe: true, stops: restStops, data, loading: false } : r));
  const retryRoute = () => setRoute((r) => (r ? { ...r, rerouted: null, tries: (r.tries || 0) + 1, loading: true } : r));
  function startNav(kind) {
    if (kind === "live") viewBefore.current = null; // человек ушёл с места — старый вид уже ни к чему
    setNavMode(kind);
  }
  function stopNav() {
    setNavMode(null);
    setNavLine(null);
    setTimeout(() => setDemoPos(null), 100); // после уборки навигатора: он ещё раз присылает последнюю точку
    setTimeout(() => overview(true), 650); // обратно к обзору маршрута целиком
  }

  function locateMe() {
    setLocating(true);
    setLocateError(false);
    if (stopWatch.current && me) {
      setLocating(false);
      camera.current?.flyTo({ center: me, zoom: 16, padding: NO_PAD });
      return;
    }
    startWatch(true);
  }

  function startWatch(fly) {
    let first = fly;
    stopWatch.current?.(); // нажали ещё раз, пока ждали первую точку
    stopWatch.current = watchPosition(
      (p) => {
        setMe(p);
        if (first) {
          first = false;
          setLocating(false);
          camera.current?.flyTo({ center: p, zoom: 16, padding: NO_PAD });
        }
      },
      () => {
        stopWatch.current = null;
        setLocating(false);
        // «рядом» включено, а геолокацию запретили — не делаем вид, что человека видно
        if (near.on) {
          near.stop();
          setNearGeoErr(true);
          setNearAsk(true);
        }
        setLocateError(true);
      },
      { timeInterval: 5000 },
    );
  }

  useEffect(() => {
    locateRef.current = locateMe;
    watchRef.current = startWatch;
  });
  // ушли с карты — gps не держим; вернулись — включаем снова, камеру не трогаем
  useEffect(() => {
    if (live) {
      if (paused.current) watchRef.current?.(false);
      paused.current = false;
    } else if (stopWatch.current) {
      stopWatch.current();
      stopWatch.current = null;
      paused.current = true;
    }
  }, [live]);
  // включено с прошлого раза — сразу геолокация, иначе себя не отправить и других не увидеть
  useEffect(() => {
    if (near.on && !me && live) locateRef.current?.();
  }, [near.on, me, live]);

  function onPlacePress(e) {
    e.stopPropagation?.();
    const fs = e.nativeEvent.features || [];
    const f = fs.reduce((best, x) => (!best || (x.properties.prio ?? 9) < (best.properties.prio ?? 9) ? x : best), null);
    // кружок с числом — подъезжаем ближе, пока он не распадётся на места
    if (f?.properties.point_count) {
      const center = f.geometry.coordinates;
      placesSource.current?.getClusterExpansionZoom(f.properties.cluster_id).then((zoom) => camera.current?.easeTo({ center, zoom: zoom + 0.5, padding: NO_PAD, duration: 500 }), () => {});
      return;
    }
    const p = f && PLACES.find((x) => x.id === f.properties.id);
    if (!p) return;
    if (own) return addPoint({ lng: p.lng, lat: p.lat, label: placeName(p) });
    setSearchOpen(false);
    setPicked(p);
    camera.current?.easeTo({ center: [p.lng, p.lat], padding: PICK_PAD, duration: 400 });
  }
  function onTourPress(e) {
    e.stopPropagation?.();
    const raw = byId(e.nativeEvent.features?.[0]?.properties?.id);
    if (raw && own) return addPoint({ lng: raw.lng, lat: raw.lat, label: loc(raw).title });
    if (raw) router.push(`/tour/${encodeURIComponent(raw.id)}`);
  }
  function onMapPress(e) {
    if (own && !navMode) {
      const [lng, lat] = e.nativeEvent.lngLat;
      return addPoint({ lng, lat, free: true, label: t("map.own.point") });
    }
    setSearchOpen(false);
    setPicked(null);
    setList(false);
  }

  const text = c.ink; // подписи меток: ореол — фон карты (на сайте #12161F / #FFFFFF)
  const halo = theme === "dark" ? c.bg : c.card;
  // новый объект = карта перезаливает источник, поэтому данные меняем только вместе с их содержимым
  const stopsFC = useMemo(() => fc(routePoints(route).map(({ lng, lat, ...props }) => point(lng, lat, props))), [route]);
  const lineFC = useMemo(() => (navMode && navLine ? routeLine(navLine, false) : routeLine(routeData?.coords, routeData?.approx)), [navMode, navLine, routeData]);
  const shown = demoPos || me;
  const meFC = useMemo(() => fc(shown ? [point(shown[0], shown[1], meHeading != null ? { heading: meHeading } : {})] : []), [shown, meHeading]);
  const pickedFC = useMemo(() => fc(picked ? [point(picked.lng, picked.lat, { icon: `pin-${picked.cat}`, label: placeName(picked) })] : []), [picked, placeName]);
  const listOn = list && !picked && !route && !nearAsk && !nearPerson;
  const listPlaces = useMemo(() => (listOn ? nearPlaces(PLACES, cat, me || CENTER, saved) : []), [listOn, cat, saved, me, PLACES, CENTER]);
  const group = MAP_GROUPS.find((g) => g.id === cat || CAT_GROUPS[g.id]?.includes(cat));
  const savedCount = useMemo(() => savedPlaces(saved, PLACES).length, [saved, PLACES]);
  const routeTo = (p) => startRoute([{ lng: p.lng, lat: p.lat, label: placeName(p) }], t("map.nav.title"));
  const tourCat = CAT.tours;
  const shadow = { shadowColor: "#000", shadowOpacity: c.dark ? 0.45 : 0.12, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 8 };
  const sheet = [{ position: "absolute", left: 14, right: 14, bottom: above(16), gap: 10, padding: 14, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }, shadow];
  const sheetProps = { style: sheet, entering: sheetIn, exiting: sheetOut };
  const sheetBtn = (main) => ({ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 40, minWidth: 44, paddingHorizontal: 14, borderRadius: RADIUS.btn, borderWidth: 1, borderColor: main ? c.accent : c.line, backgroundColor: main ? c.accent : c.card, ...(main ? { flex: 1 } : null) });
  const chip = (on, flat) => [{ height: H.chip, borderRadius: 999, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: on ? c.solid : c.card, borderWidth: 1, borderColor: on ? c.solid : c.line }, !flat && shadow];
  const drawn = route?.data?.coords.length > 1;
  const noRoad = Boolean(route?.data?.approx) && !route.loading && drawn; // дорогу не нашли, на карте — только направление
  const navigating = Boolean(navMode && route?.data);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {json && (
        <Map
          ref={mapView}
          key={attempt}
          style={{ flex: 1 }}
          mapStyle={json}
          logo={false}
          attributionPosition={{ bottom: above(-8), left: 8 }}
          onPress={onMapPress}
          onRegionWillChange={(e) => e.nativeEvent.userInteraction && (setSearchOpen(false), setUserMoved((n) => n + 1))}
          onDidFinishLoadingMap={() => setLoaded(true)}
          onDidFailLoadingMap={() => setMapFailed(true)}
        >
          <Camera ref={camera} initialViewState={{ center: mapCenter(city), zoom: city.zoom }} minZoom={6} maxZoom={19} />
          <MapPins />
          {/* линия маршрута — под метками; прямые (сервис не ответил) — пунктиром */}
          <GeoJSONSource id="route" data={lineFC}>
            <Layer id="route-casing" type="line" layout={{ "line-join": "round", "line-cap": "round" }} paint={{ "line-color": c.onDark, "line-width": 9, "line-opacity": c.dark ? 0.25 : 0.9 }} />
            <Layer id="route-line" type="line" layout={{ "line-join": "round", "line-cap": "round" }} paint={{ "line-color": C_TOUR, "line-width": 5 }} />
            <Layer id="route-approx" type="line" filter={["==", ["get", "approx"], true]} layout={{ "line-join": "round" }} paint={{ "line-color": c.bg, "line-width": 3, "line-dasharray": [1, 2] }} />
          </GeoJSONSource>
          {/* издалека места собираются в кружки с числом, вблизи — обычные метки */}
          <GeoJSONSource ref={placesSource} id="places" data={placeFeatures} cluster clusterMaxZoom={12} clusterRadius={46} onPress={routing ? undefined : onPlacePress}>
            <Layer
              id="places"
              type="symbol"
              filter={["all", SINGLE, ["!=", ["get", "id"], picked?.id || ""]]}
              layout={{
                ...pinsLayout,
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
              }}
              paint={{ ...pinsPaint, "text-color": text, "text-halo-color": halo, "text-halo-width": 1.4 }}
            />
            <Layer
              id="clusters"
              type="circle"
              filter={["has", "point_count"]}
              layout={pinsLayout}
              paint={{ "circle-radius": ["step", ["get", "point_count"], 16, 25, 20, 100, 25], "circle-color": c.solid, "circle-stroke-color": halo, "circle-stroke-width": 2.5, "circle-opacity": routing ? 0 : 1, "circle-stroke-opacity": routing ? 0 : 1 }}
            />
            <Layer
              id="clusters-n"
              type="symbol"
              filter={["has", "point_count"]}
              layout={{ ...pinsLayout, "text-field": ["get", "point_count_abbreviated"], "text-font": font, "text-size": 13, "text-allow-overlap": true }}
              paint={{ "text-color": c.onSolid, "text-opacity": routing ? 0 : 1 }}
            />
          </GeoJSONSource>
          <GeoJSONSource id="tours" data={tourFeatures} onPress={routing ? undefined : onTourPress}>
            <Layer
              id="tours"
              type="symbol"
              layout={{
                ...pinsLayout,
                "icon-image": "pin-tours",
                "icon-allow-overlap": true,
                "text-field": ["step", ["zoom"], "", 13, ["get", "label"]],
                "text-font": font,
                "text-size": 12,
                "text-offset": [0, 1.6],
                "text-anchor": "top",
                "text-optional": true,
                "text-max-width": 10,
              }}
              paint={{ ...pinsPaint, "text-color": text, "text-halo-color": halo, "text-halo-width": 1.6 }}
            />
          </GeoJSONSource>
          {/* «я»: точка, в навигации — стрелка по ходу движения */}
          <GeoJSONSource id="me" data={meFC}>
            <Layer id="me" type="circle" filter={["!", ["has", "heading"]]} paint={{ "circle-radius": 8, "circle-color": c.indigo, "circle-stroke-color": c.onDark, "circle-stroke-width": 3 }} />
            <Layer
              id="me-arrow"
              type="symbol"
              filter={["has", "heading"]}
              layout={{ "icon-image": "nav-arrow", "icon-rotate": ["get", "heading"], "icon-rotation-alignment": "map", "icon-pitch-alignment": "map", "icon-allow-overlap": true, "icon-ignore-placement": true }}
            />
          </GeoJSONSource>
          {/* выбранное место — крупнее остальных */}
          <GeoJSONSource id="picked" data={pickedFC}>
            <Layer
              id="picked"
              type="symbol"
              layout={{ "icon-image": ["get", "icon"], "icon-size": 1.6, "icon-allow-overlap": true, "text-field": ["get", "label"], "text-font": font, "text-size": 13, "text-offset": [0, 1.8], "text-anchor": "top", "text-max-width": 10 }}
              paint={{ "text-color": text, "text-halo-color": halo, "text-halo-width": 1.8 }}
            />
          </GeoJSONSource>
          {/* номера остановок — поверх всех меток */}
          <GeoJSONSource id="route-stops" data={stopsFC} onPress={own && !navMode ? (e) => e.stopPropagation?.() : undefined}>
            <Layer id="route-stops" type="circle" paint={{ "circle-radius": STOP_RADIUS, "circle-color": stopColor(C_TOUR, c.indigo), "circle-stroke-color": c.onDark, "circle-stroke-width": 2.5 }} />
            <Layer id="route-stops-num" type="symbol" layout={{ "text-field": ["get", "n"], "text-font": font, "text-size": 12, "text-allow-overlap": true }} paint={{ "text-color": c.onDark }} />
            <Layer id="route-stops-name" type="symbol" layout={{ "text-field": ["get", "label"], "text-font": font, "text-size": 13, "text-offset": [0, 1.5], "text-anchor": "top", "text-max-width": 10 }} paint={{ "text-color": text, "text-halo-color": halo, "text-halo-width": 1.8 }} />
          </GeoJSONSource>
          {near.on && !route && <NearbyMarkers people={near.here} onPick={(p) => (setPicked(null), setNearAsk(false), setNearWant(false), setNearPick(p))} />}
        </Map>
      )}

      {navigating ? (
        <Navigator
          camera={camera}
          route={route}
          demo={navMode === "demo"}
          onReroute={onReroute}
          onExit={stopNav}
          userMoved={userMoved}
          setMe={(p, h) => (p && (navMode === "demo" ? setDemoPos(p) : setMe(p)), setMeHeading(h))}
          setLine={setNavLine}
        />
      ) : (
        <>
          {/* поиск и чипы; во время маршрута убираем: карте нужно место */}
          {!route && <SafeAreaView edges={["top"]} style={{ position: "absolute", top: 0, left: 0, right: 0 }} pointerEvents="box-none">
            <View style={{ paddingHorizontal: 14, paddingTop: 14 }} pointerEvents="box-none">
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: H.btn, paddingHorizontal: 14, borderRadius: RADIUS.btn, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.bg, shadowColor: "#000", shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
                <CityButton style={{ marginRight: 2, paddingRight: 10, borderRightWidth: 1, borderColor: c.line }} />
                <Search color={c.muted2} size={18} />
                <TextInput
                  ref={searchInput}
                  value={query}
                  onChangeText={(v) => (setQuery(v), setSearchOpen(true))}
                  onFocus={() => setSearchOpen(true)}
                  onSubmitEditing={() => q && (tourHits[0] ? openTour(tourHits[0]) : placeHits[0] && openPlace(placeHits[0]))}
                  returnKeyType="search"
                  placeholder={t("map.search")}
                  placeholderTextColor={c.muted}
                  style={{ flex: 1, ...FONT.ui, fontSize: 15, color: c.ink }}
                />
                {query ? (
                  <Pressable onPress={() => setQuery("")} accessibilityLabel={t("map.poi.close")} hitSlop={8} style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: c.bg2 }}>
                    <X color={c.muted} size={16} />
                  </Pressable>
                ) : null}
              </View>
              {searchOpen && (q || tourHits.length > 0) && (
                <EnterView entering={sheetIn} style={[{ marginTop: 8, padding: 4, maxHeight: 360, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }, shadow]}>
                  <ScrollView keyboardShouldPersistTaps="handled">
                    {!q && <Text style={{ paddingTop: 8, paddingHorizontal: 10, paddingBottom: 4, ...FONT.bold, fontSize: 11, color: c.muted }}>{t("map.ideas")}</Text>}
                    {tourHits.map((raw) => {
                      const e = loc(raw);
                      return (
                        <ResultRow key={raw.id} c={c} color={tourCat.color} Icon={tourCat.Icon} title={e.title} sub={`${e.type || e.place}${me ? ` · ${distLabel(raw.lat, raw.lng)}` : ""}`} onPress={() => openTour(raw)} />
                      );
                    })}
                    {q && tourHits.length === 0 && placeHits.length === 0 && streets.length === 0 && !(streetsOff && !placesFailed && !placesLoading) && (
                      <Text style={{ paddingVertical: 12, paddingHorizontal: 10, ...FONT.bold, fontSize: 13, color: c.muted }}>{t(placesFailed ? "map.placesError" : placesLoading ? "map.loading" : "common.nothing")}</Text>
                    )}
                    {placeHits.map((p) => (
                      <ResultRow key={p.id} c={c} color={CAT[p.cat].color} Icon={CAT[p.cat].Icon} title={placeName(p)} sub={`${t(`map.cat.${p.cat}`)}${me ? ` · ${distLabel(p.lat, p.lng)}` : ""}`} onPress={() => openPlace(p)} />
                    ))}
                    {streets.map((st) => (
                      <ResultRow key={st.id} c={c} color={c.muted} Icon={MapPin} title={st.name} sub={st.sub} onPress={() => (setSearchOpen(false), setQuery(""), camera.current?.flyTo({ center: [st.lng, st.lat], zoom: 16.5, padding: NO_PAD, duration: 600 }))} />
                    ))}
                    {streetsOff && <Text style={{ paddingVertical: 12, paddingHorizontal: 10, ...FONT.bold, fontSize: 13, color: c.muted }}>{t("map.streetsOff")}</Text>}
                  </ScrollView>
                </EnterView>
              )}
              <ChipsRow label={t("map.filters")}>
                {MAP_GROUPS.map((g) => {
                  const on = group === g;
                  return (
                    <Pressable key={g.id} onPress={() => pickCat(on ? "all" : g.id)} accessibilityRole="button" accessibilityState={{ selected: on }} style={({ pressed }) => [chip(on), pressed && { transform: [{ scale: 0.96 }] }]}>
                      {/* тёмно-синий значок культуры на тёмном фоне не виден — тогда цвет текста */}
                      <g.Icon color={on ? c.onSolid : g.color === C_CULTURE ? c.ink : g.color} size={14} />
                      <Text style={{ ...FONT.bold, fontSize: 13, color: on ? c.onSolid : c.ink }}>{t(`map.cat.${g.id}`)}{g.id === "saved" && savedCount > 0 ? ` ${savedCount}` : ""}</Text>
                    </Pressable>
                  );
                })}
              </ChipsRow>
              {CAT_GROUPS[group?.id] && (
                <ChipsRow key={group.id} label={t(`map.cat.${group.id}`)}>
                  {[group.id, ...CAT_GROUPS[group.id]].map((id) => (
                    <Pressable key={id} onPress={() => pickCat(id)} accessibilityRole="button" accessibilityState={{ selected: cat === id }} style={({ pressed }) => [chip(cat === id), pressed && { transform: [{ scale: 0.96 }] }]}>
                      <Text style={{ ...FONT.bold, fontSize: 13, color: cat === id ? c.onSolid : c.ink }}>{t(id === group.id ? "map.cat.all" : `map.cat.${id}`)}</Text>
                    </Pressable>
                  ))}
                </ChipsRow>
              )}
              {(!loaded || noPlaces) && (
                <View accessibilityLiveRegion="polite" style={[{ alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36, marginTop: 10, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }, shadow]}>
                  <Text style={{ flexShrink: 1, ...FONT.bold, fontSize: 13, color: c.muted }}>{t(failed ? "map.failedTitle" : noPlaces ? "map.placesError" : "map.loading")}</Text>
                  {(failed || noPlaces) && (
                    <Pressable onPress={() => (failed && retry(), placesFailed && retryPlaces())} accessibilityRole="button" hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 36 }}>
                      <RotateCw color={c.accent} size={14} />
                      <Text style={{ ...FONT.heavy, fontSize: 13, color: c.accent }}>{t("status.retry")}</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          </SafeAreaView>}

          {!picked && !route && !listOn && !nearAsk && !nearPerson && (
            <View pointerEvents="box-none" style={{ position: "absolute", left: 44, right: 64, bottom: above(20), flexDirection: "row", flexWrap: "wrap-reverse", justifyContent: "center", gap: 8 }}>
              {cat !== "tours" && <Pressable onPress={() => setList(true)} accessibilityRole="button" style={({ pressed }) => [chip(false), pressed && { transform: [{ scale: 0.96 }] }]}>
                <List color={c.ink} size={16} />
                <Text style={{ ...FONT.bold, fontSize: 13, color: c.ink }}>{t("map.near")}</Text>
              </Pressable>}
              <Pressable onPress={startOwn} accessibilityRole="button" style={({ pressed }) => [chip(false), pressed && { transform: [{ scale: 0.96 }] }]}>
                <Route color={c.ink} size={16} />
                <Text style={{ ...FONT.bold, fontSize: 13, color: c.ink }}>{t("map.own")}</Text>
              </Pressable>
            </View>
          )}

          {/* под карточкой места или маршрута кнопку не видно (на сайте карточка лежит поверх) */}
          {!picked && !route && !listOn && !nearAsk && !nearPerson && (
          <View style={{ position: "absolute", right: 14, bottom: above(16), gap: 10 }}>
            {near.on && <NearbyChatButton unread={nearChat.unread} onPress={() => router.push("/near-chat")} />}
            {nearbyOn && (
              <View style={{ borderRadius: H.iconBtn / 2, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 9, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
                <NearbyButton on={near.on} count={near.here.length} onPress={() => (user ? setNearAsk(true) : (setNearWant(true), router.push("/login")))} />
              </View>
            )}
            <View style={{ borderRadius: H.iconBtn / 2, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 9, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
              <IconButton label={t("map.locate")} onPress={locateMe}>
                <Navigation color={locating ? c.muted2 : c.accent} size={18} />
              </IconButton>
            </View>
          </View>
          )}

          {route ? (
            <EnterView
              key="route"
              entering={sheetIn}
              exiting={sheetOut}
              style={sheet}
              onLayout={(e) => {
                const h = e.nativeEvent.layout.height;
                if (Math.abs(h - routeH.current) < 2) return;
                routeH.current = h;
                overview();
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: C_TOUR }}>
                  <Route color={c.onDark} size={18} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{route.title}</Text>
                  <Text style={{ ...FONT.bold, fontSize: 13, color: c.muted }}>
                    {route.loading || (!route.data && !own)
                      ? t("map.nav.loading")
                      : !drawn
                        ? ""
                        : noRoad
                          ? t("map.nav.straight", { km: fmtKm(route.data.distance, locale, t) })
                          : `${fmtKm(route.data.distance, locale, t)} · ${fmtDuration(Math.max(1, Math.round(route.data.duration / 60)))}`}
                    {own || route.stops.length > 1 ? `${drawn || route.loading ? " · " : ""}${t("map.nav.stops", { n: route.stops.length })}` : ""}
                  </Text>
                </View>
                <CloseBtn c={c} label={t("map.nav.end")} onPress={endRoute} />
              </View>
              <View style={{ flexDirection: "row", gap: 8 }} accessibilityRole="tablist">
                {[
                  { id: "foot", Icon: Footprints, label: t("map.nav.walk") },
                  { id: "car", Icon: Car, label: t("map.nav.car") },
                ].map((m) => {
                  const on = route.mode === m.id;
                  return (
                    <Pressable key={m.id} onPress={() => setMode(m.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={chip(on, true)}>
                      <m.Icon color={on ? c.onSolid : c.ink} size={14} />
                      <Text style={{ ...FONT.bold, fontSize: 13, color: on ? c.onSolid : c.ink }}>{m.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {own && (!drawn || route.stops.length >= OWN_MAX) && <SheetRow c={c} text={route.stops.length >= OWN_MAX ? t("map.own.max", { n: OWN_MAX }) : t("map.own.hint")} />}
              <ScrollView style={{ maxHeight: own ? 120 : 132 }} contentContainerStyle={{ gap: own ? 0 : 6 }}>
                {route.start && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={{ width: 12, height: 12, marginHorizontal: 5, borderRadius: 6, borderWidth: 3, borderColor: c.accent }} />
                    <Text style={{ ...FONT.bold, fontSize: 13, color: c.muted }}>{route.startIsMe ? t("map.nav.fromMe") : cityName(city.id)}</Text>
                  </View>
                )}
                {route.stops.map((s, i) => (
                  <View key={`${s.lng},${s.lat},${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: c.solid }}>
                      <Text style={{ ...FONT.heavy, fontSize: 11, color: c.onDark }}>{i + 1}</Text>
                    </View>
                    <Text numberOfLines={1} style={{ flex: 1, ...FONT.bold, fontSize: 13, color: c.ink }}>{s.label}</Text>
                    {own && (
                      <>
                        <StopBtn c={c} Icon={ArrowUp} label={`${t("map.own.up")}: ${i + 1}`} disabled={i === 0} onPress={() => setStops((x) => moveStop(x, i, -1))} />
                        <StopBtn c={c} Icon={ArrowDown} label={`${t("map.own.down")}: ${i + 1}`} disabled={i === route.stops.length - 1} onPress={() => setStops((x) => moveStop(x, i, 1))} />
                        <StopBtn c={c} Icon={X} label={`${t("map.own.remove")}: ${i + 1}`} onPress={() => setStops((x) => removeStop(x, i))} />
                      </>
                    )}
                  </View>
                ))}
              </ScrollView>
              {noRoad ? (
                <View accessibilityRole="alert" style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 12, borderRadius: RADIUS.btn, backgroundColor: c.accentGlow }}>
                  <TriangleAlert color={c.accentDark} size={20} />
                  <Text style={{ flex: 1, ...FONT.bold, fontSize: 15, lineHeight: 20, color: c.ink }}>{t("map.nav.failed")}</Text>
                </View>
              ) : route.note ? (
                <SheetRow c={c} text={t(route.note)} />
              ) : null}
              {drawn && !noRoad && !own && !route.loading && !route.startIsMe && !route.note && <SheetRow c={c} text={t("nav.demoHint")} />}
              {drawn && (own || !route.loading) && (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Pressable accessibilityRole="button" disabled={!noRoad && (!loaded || route.loading)} onPress={() => (noRoad ? retryRoute() : startNav(route.startIsMe ? "live" : "demo"))} style={({ pressed }) => [sheetBtn(true), { minHeight: H.btn }, pressed && { transform: [{ scale: 0.97 }] }]}>
                    {noRoad ? <RotateCw color={c.onDark} size={18} /> : <Navigation color={c.onDark} size={18} />}
                    <Text numberOfLines={1} style={{ flexShrink: 1, ...FONT.heavy, fontSize: 15, color: c.onDark }}>{t(noRoad ? "status.retry" : route.startIsMe ? "nav.start" : "nav.demo")}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="link" onPress={() => open2gis(route.stops.at(-1))} style={({ pressed }) => [sheetBtn(false), { minHeight: H.btn }, pressed && { transform: [{ scale: 0.97 }] }]}>
                    <MapIcon color={c.ink} size={16} />
                    <Text style={{ ...FONT.bold, fontSize: 13, color: c.ink }}>{t("map.poi.open2gis")}</Text>
                  </Pressable>
                </View>
              )}
            </EnterView>
          ) : nearAsk || nearPerson ? (
            <NearbySheet
              ask={nearAsk}
              person={nearPerson}
              on={near.on}
              count={near.here.length}
              me={me}
              style={sheet}
              btn={sheetBtn}
              entering={sheetIn}
              exiting={sheetOut}
              onClose={() => (setNearAsk(false), setNearWant(false), setNearPick(null))}
              geoErr={nearGeoErr}
              checking={nearChecking}
              onStart={async () => {
                // включаем только с геолокацией: без своей точки тебя не видно и ты никого не видишь
                setNearChecking(true);
                const pos = await getPosition();
                setNearChecking(false);
                if (!pos) return setNearGeoErr(true);
                setNearGeoErr(false);
                setMe(pos);
                near.start();
                setNearAsk(false);
                setNearWant(false);
                locateMe();
              }}
              onStop={() => (near.stop(), setNearAsk(false), setNearWant(false), setNearPick(null))}
              onWrite={() => {
                const p = nearPerson;
                setNearPick(null);
                router.push({ pathname: "/near-chat", params: { to: p.user_id, name: p.name || "", avatar: p.avatar_url || "" } });
              }}
              onRoute={() => {
                const p = nearPerson;
                setNearPick(null);
                startRoute([{ lng: p.lng, lat: p.lat, label: p.name || t("near.anon") }], t("near.walkTo"));
              }}
            />
          ) : picked ? (
            <PlaceSheet
              key={picked.id}
              sheet={sheetProps}
              place={picked}
              name={placeName(picked)}
              dist={distLabel(picked.lat, picked.lng)}
              saved={saved.has(savedPlaceId(picked))}
              onToggleSave={() => toggleSave(savedPlaceId(picked))}
              been={saved.has(beenId(picked))}
              onCheckIn={() => toggleSave(beenId(picked))}
              onRoute={() => routeTo(picked)}
              onClose={() => setPicked(null)}
            />
          ) : listOn ? (
            <PlaceList key={`list-${cat}`} sheet={sheetProps} cat={cat} places={listPlaces} placeName={placeName} distOf={(p) => distLabel(p.lat, p.lng)} onPick={openPlace} onRoute={routeTo} onClose={() => setList(false)} />
          ) : null}

          {near.on && near.error && !locateError && (
            <EnterText entering={sheetIn} exiting={sheetOut} style={{ position: "absolute", left: 14, right: 14, bottom: above(70), paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, overflow: "hidden", backgroundColor: c.toast, color: c.onDark, ...FONT.bold, fontSize: 13, textAlign: "center" }}>
              {t("near.error")}
            </EnterText>
          )}
          {locateError && (
            <EnterText entering={sheetIn} exiting={sheetOut} style={{ position: "absolute", left: 14, right: 14, bottom: above(70), paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, overflow: "hidden", backgroundColor: c.toast, color: c.onDark, ...FONT.bold, fontSize: 13, textAlign: "center" }}>
              {t("map.locateError")}
            </EnterText>
          )}
          {!failed && !noPlaces && !placesLoading && json && count === 0 && cat !== "saved" && !(searchOpen && q) && (
            <SafeAreaView edges={["top"]} pointerEvents="none" style={{ position: "absolute", top: 120, left: 14, right: 14 }}>
              <EnterText entering={sheetIn} exiting={sheetOut} style={{ paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, overflow: "hidden", backgroundColor: c.toast, color: c.onDark, ...FONT.bold, fontSize: 13, textAlign: "center" }}>
                {t("common.nothing")}
              </EnterText>
            </SafeAreaView>
          )}
        </>
      )}
      {/* вместо загрузки — козёл; карту собирают и в фоне, поэтому идёт, только когда вкладка открыта */}
      {!arrived && path === "/map" && (from.id !== city.id || !(loaded || failed)) && (
        <CityTravel from={from} to={city} isReady={() => loaded || failed} onDone={() => (setArrived(true), setLastMapCity(city))} bottom={above(40)} />
      )}
    </View>
  );
}

function ResultRow({ c, color, Icon, title, sub, onPress }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 12, backgroundColor: pressed ? c.bg2 : "transparent" })}>
      <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: color }}>
        <Icon color={c.onDark} size={14} />
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ ...FONT.bold, fontSize: 13, color: c.ink }}>{title}</Text>
        <Text numberOfLines={1} style={{ ...FONT.bold, fontSize: 11, color: c.muted }}>{sub}</Text>
      </View>
    </Pressable>
  );
}

function SheetRow({ c, Icon, text, color }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      {Icon && <Icon color={color || c.muted} size={14} />}
      <Text style={{ flex: 1, ...FONT.bold, fontSize: 13, color: color || c.muted }}>{text}</Text>
    </View>
  );
}

function StopBtn({ c, Icon, label, disabled, onPress }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.25 : 1 }}>
      <Icon color={c.ink} size={16} />
    </Pressable>
  );
}

function CloseBtn({ c, label, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} hitSlop={4} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
      <X color={c.ink} size={18} />
    </Pressable>
  );
}

function ChipsRow({ label, children }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10, overflow: "visible", flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingBottom: 2 }} keyboardShouldPersistTaps="handled" accessibilityLabel={label}>
      {children}
    </ScrollView>
  );
}
