// Движок карты (maplibre, ~330 КБ сжатый) — отдельным файлом: поиск и список мест на карте работают, пока он грузится.
import * as maplibregl from "maplibre-gl";
// воркер maplibre собираем сами: по умолчанию он ищется рядом с бандлом, а Vite его туда не кладёт
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { registerOshProtocol } from "./offlineMap";

maplibregl.setWorkerUrl(workerUrl);
// тайлы, шрифты и значки — через кэш (карта Оша работает без интернета)
registerOshProtocol(maplibregl);

export const { Map, Marker, AttributionControl } = maplibregl;
