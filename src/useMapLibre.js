// Карта maplibre для React: ленивый движок, стиль в цветах приложения, метки, повтор после ошибки.
import { useCallback, useEffect, useRef, useState } from "react";
// воркер maplibre собираем сами: по умолчанию он ищется рядом с бандлом, а Vite его туда не кладёт
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { MAP_CATS, PALETTE, recolor } from "./mapStyle";
import { ARROW_SIZE, ARROW_SVG, pinSize, pinSvg } from "./map-pins";
import { cachedFetch, registerOshProtocol, toOsh } from "./offlineMap";
import { useSettings } from "./settings-context";
import { watchLostTiles } from "./lost-tiles";
import { isStaleChunk, reloadFresh } from "./stale-chunk";

// движок грузим один раз; не скачался — следующая попытка начинает заново
let engine = null;
let loading = null;
export function loadEngine() {
  // воркер (~0,5 МБ) карта попросит, только когда запустится движок, — качаем сразу вместе с ним: на медленной сети это секунды
  if (!loading) fetch(workerUrl).catch(() => {});
  loading ||= import("./map-engine.js").then(
    (m) => {
      m.setWorkerUrl(workerUrl);
      registerOshProtocol(m); // тайлы, шрифты и значки — через кэш: карта работает без интернета
      return (engine = m);
    },
    (err) => {
      loading = null;
      throw err;
    },
  );
  return loading;
}
export const getEngine = () => engine;

const SLOW_MS = 30000; // столько ждём карту, потом показываем «повторить» (загрузка при этом не прерывается)

function svgImage(svg, size) {
  return new Promise((resolve, reject) => {
    const img = new Image(size * 2, size * 2);
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}
let pinImages = null; // [имя, картинка] — рисуются в 2× один раз на всё приложение

// gone() — карту закрыли, пока рисовались метки: у удалённой карты hasImage падает
async function addPins(map, gone) {
  pinImages ||= Promise.all([
    ...MAP_CATS.map(async (cat) => [`pin-${cat.id}`, await svgImage(pinSvg(cat), pinSize(cat.id))]),
    svgImage(ARROW_SVG, ARROW_SIZE).then((img) => ["nav-arrow", img]),
  ]);
  for (const [name, img] of await pinImages) {
    if (!gone() && !map.hasImage(name)) map.addImage(name, img, { pixelRatio: 2 });
  }
}

const tilesAlive = () => fetch("https://tiles.openfreemap.org/planet", { method: "HEAD", cache: "no-store" }).then((r) => r.ok, () => false);

const styleCache = new Map();

async function loadStyle(theme, lang) {
  const base = PALETTE[theme].base;
  if (!styleCache.has(base)) {
    styleCache.set(
      base,
      cachedFetch(`https://tiles.openfreemap.org/styles/${base}`).then((r) => r.json()),
    );
  }
  try {
    return recolor(await styleCache.get(base), theme, lang, toOsh);
  } catch (err) {
    styleCache.delete(base); // при следующей попытке — заново
    throw err;
  }
}

// тема, которая реально стоит на <html> (data-theme ставит SettingsProvider)
function useResolvedTheme() {
  const read = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  const [theme, setTheme] = useState(read);
  useEffect(() => {
    const obs = new MutationObserver(() => setTheme(read()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);
  return theme;
}

// Создаёт карту и держит стиль в актуальной теме/языке. onStyle вызывается после
// каждой (пере)загрузки стиля — там добавляются свои источники и слои.
// failed — не загрузилась или грузится слишком долго; retry() — попробовать ещё раз.
export function useMapLibre(ref, options, onStyle) {
  const { lang } = useSettings();
  const theme = useResolvedTheme();
  const mapRef = useRef(null);
  const onStyleRef = useRef(onStyle);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const lostEngine = useRef(0); // сколько раз не скачался файл движка
  const again = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);
  // не скачался и со второго раза — на сервере его уже нет (новая версия), поможет только свежая страница
  const retry = useCallback(() => (lostEngine.current > 1 && navigator.onLine !== false ? reloadFresh("map") : again()), [again]);

  useEffect(() => {
    onStyleRef.current = onStyle;
  });

  useEffect(() => {
    let cancelled = false;
    const fail = () => !cancelled && setFailed(true);
    const slow = setTimeout(fail, SLOW_MS);
    Promise.all([loadEngine(), loadStyle(theme, lang)])
      .then(([lib, style]) => {
        if (cancelled || !ref.current) return;
        let map = mapRef.current;
        if (!map) {
          const { memo, ...mapOptions } = options;
          map = new lib.Map({ container: ref.current, style, attributionControl: false, ...mapOptions, ...memo });
          map.addControl(new lib.AttributionControl({ compact: true }), "bottom-left");
          mapRef.current = map;
          // список тайлов не скачался — карта пустая; одиночные куски просит снова watchLostTiles
          map.on("error", (e) => (e.sourceId === "openmaptiles" && !e.tile ? setFailed(true) : console.warn(e.error)));
          watchLostTiles(map, "openmaptiles", tilesAlive);
        } else {
          map.setStyle(style, { diff: false });
        }
        map.once("style.load", async () => {
          if (cancelled) return;
          await addPins(map, () => cancelled);
          if (cancelled) return;
          clearTimeout(slow);
          onStyleRef.current?.(map);
          setReady(true);
          setFailed(false);
        });
      })
      .catch((err) => {
        clearTimeout(slow);
        console.warn(err);
        if (isStaleChunk(err)) lostEngine.current += 1;
        fail();
      });
    return () => {
      cancelled = true;
      clearTimeout(slow);
    };
    // options — константа места вызова
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, lang, attempt]);

  // интернет вернулся — пробуем сами
  useEffect(() => {
    if (!failed) return undefined;
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [failed, again]);

  // подпись © OpenStreetMap показана 5 секунд, дальше — под значком «i»
  useEffect(() => {
    if (!ready) return undefined;
    const id = setTimeout(() => {
      const el = ref.current?.querySelector(".maplibregl-ctrl-attrib");
      el?.classList.remove("maplibregl-compact-show");
      el?.removeAttribute("open");
    }, 5000);
    return () => clearTimeout(id);
  }, [ready, ref]);

  // memo — где была камера: вернулись с экрана тура — карта там же, а не снова в центре
  const memo = options.memo;
  useEffect(
    () => () => {
      const map = mapRef.current;
      if (map && memo) Object.assign(memo, { center: map.getCenter().toArray(), zoom: map.getZoom() });
      map?.remove();
      mapRef.current = null;
    },
    [memo],
  );

  return { mapRef, failed, ready, retry };
}

export const fc = (features) => ({ type: "FeatureCollection", features });
export const point = (lng, lat, properties) => ({ type: "Feature", geometry: { type: "Point", coordinates: [lng, lat] }, properties });

// [[запад, юг], [восток, север]] — рамка вокруг точек [lng, lat]
export function boundsOf(pts) {
  const lng = pts.map((p) => p[0]);
  const lat = pts.map((p) => p[1]);
  return [
    [Math.min(...lng), Math.min(...lat)],
    [Math.max(...lng), Math.max(...lat)],
  ];
}
