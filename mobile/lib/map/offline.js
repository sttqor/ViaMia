// Карта Оша без интернета — как src/offlineMap.js на сайте, но через офлайн-пакеты MapLibre:
// тот же район (Ош, Сулайман-Тоо, аэропорт, Кара-Суу), масштабы 8–14, обе темы.
import { OfflineManager } from "@maplibre/maplibre-react-native";
import { PALETTE } from "../../../src/mapStyle";

const BOUNDS = [72.62, 40.43, 73.0, 40.66]; // [запад, юг, восток, север] — BBOX из src/offlineMap.js
const DONE_KEY = "osh-map-offline"; // тот же ключ, что на сайте: дата скачивания
const styleUrl = (theme) => `https://tiles.openfreemap.org/styles/${PALETTE[theme].base}`;

export function offlineMapSaved() {
  try {
    return localStorage.getItem(DONE_KEY);
  } catch {
    return null;
  }
}

// один пакет; onPct(0..100)
function pack(theme, onPct) {
  const name = `osh-${theme}`;
  return new Promise((resolve, reject) => {
    OfflineManager.createPack(
      { mapStyle: styleUrl(theme), bounds: BOUNDS, minZoom: 8, maxZoom: 14, metadata: { name } },
      (_p, status) => {
        onPct(status.percentage ?? 0);
        if (status.state === "complete") resolve();
      },
      (_p, err) => reject(new Error(err?.message || "offline")),
    ).catch(reject);
  });
}

const ownPacks = async () => (await OfflineManager.getPacks()).filter((p) => String(p.metadata?.name || "").startsWith("osh-"));
const drop = (packs) => Promise.all(packs.map((p) => OfflineManager.deletePack(p.id).catch(() => {})));

// скачать заново: светлый и тёмный — по очереди, старые убираем только после новых (сорвалось — карта остаётся); onProgress(done, total) как на сайте
export async function downloadOshMap(onProgress) {
  const old = await ownPacks();
  const themes = ["light", "dark"];
  try {
    for (let i = 0; i < themes.length; i++) await pack(themes[i], (pct) => onProgress(i * 100 + pct, themes.length * 100));
  } catch (err) {
    const kept = new Set(old.map((p) => p.id));
    await drop((await ownPacks().catch(() => [])).filter((p) => !kept.has(p.id)));
    throw err;
  }
  await drop(old);
  try {
    localStorage.setItem(DONE_KEY, new Date().toISOString());
  } catch {
    /* хранилище недоступно — карта всё равно скачана */
  }
}
