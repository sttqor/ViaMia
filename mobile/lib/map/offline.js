// Карта города без интернета — как src/offlineMap.js на сайте, но через офлайн-пакеты MapLibre:
// рамка города из src/cities.js, масштабы — src/tiles.js (город до 14, область мельче), обе темы.
import { OfflineManager } from "@maplibre/maplibre-react-native";
import { HOME_CITY } from "../../../src/cities";
import { PALETTE } from "../../../src/mapStyle";
import { OFFLINE_MIN_ZOOM, offlineMaxZoom } from "../../../src/tiles";

const doneKey = (id) => (id === HOME_CITY ? "osh-map-offline" : `osh-map-offline-${id}`); // те же ключи, что на сайте: дата скачивания
const styleUrl = (theme) => `https://tiles.openfreemap.org/styles/${PALETTE[theme].base}`;

export function offlineMapSaved(cityId) {
  try {
    return localStorage.getItem(doneKey(cityId));
  } catch {
    return null;
  }
}

// один пакет; onPct(0..100)
function pack(city, theme, onPct) {
  const name = `${city.id}-${theme}`;
  return new Promise((resolve, reject) => {
    OfflineManager.createPack(
      { mapStyle: styleUrl(theme), bounds: city.bbox, minZoom: OFFLINE_MIN_ZOOM, maxZoom: offlineMaxZoom(city.bbox), metadata: { name } },
      (_p, status) => {
        onPct(status.percentage ?? 0);
        if (status.state === "complete") resolve();
      },
      (_p, err) => reject(new Error(err?.message || "offline")),
    ).catch(reject);
  });
}

const ownPacks = async (id) => (await OfflineManager.getPacks()).filter((p) => String(p.metadata?.name || "").startsWith(`${id}-`));
const drop = (packs) => Promise.all(packs.map((p) => OfflineManager.deletePack(p.id).catch(() => {})));

// скачать заново: светлый и тёмный — по очереди, старые убираем только после новых (сорвалось — карта остаётся); onProgress(done, total) как на сайте
export async function downloadOshMap(city, onProgress) {
  const old = await ownPacks(city.id);
  const themes = ["light", "dark"];
  try {
    for (let i = 0; i < themes.length; i++) await pack(city, themes[i], (pct) => onProgress(i * 100 + pct, themes.length * 100));
  } catch (err) {
    const kept = new Set(old.map((p) => p.id));
    await drop((await ownPacks(city.id).catch(() => [])).filter((p) => !kept.has(p.id)));
    throw err;
  }
  await drop(old);
  try {
    localStorage.setItem(doneKey(city.id), new Date().toISOString());
  } catch {
    /* хранилище недоступно — карта всё равно скачана */
  }
}
