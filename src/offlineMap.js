import { CITIES, HOME_CITY } from "./cities";

// Карта города без интернета: заранее кладём в кэш стиль, тайлы, значки и шрифты.
// Сервис-воркер (vite.config.js → runtimeCaching "osh-map") отдаёт их из того же кэша,
// поэтому MapLibre не замечает, что сети нет. Векторные тайлы OpenFreeMap — до z14,
// дальше карта просто увеличивает их сама, так что всё влезает в ~4 МБ.
export const MAP_CACHE = "osh-map";
const STYLES = ["positron", "dark"];
// shortcut: попутно кэшируем тайлы только городов из запасного списка; новый город — дописать его рамку в cities.js
const BOXES = CITIES.map((c) => c.bbox).filter(Boolean);
const ZOOMS = [8, 9, 10, 11, 12, 13, 14];
// латиница + кириллица — этого хватает для подписей на ru/en/ky
const GLYPH_RANGES = ["0-255", "256-511", "1024-1279"];
const doneKey = (id) => (id === HOME_CITY ? "osh-map-offline" : `osh-map-offline-${id}`);

const lng2x = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z);
const lat2y = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
};

// ── свой протокол для MapLibre: osh://… = https://…, но сначала из кэша ──
// Работает везде, где есть Cache API.
// Всё, что карта загрузила по сети, тоже кладём в кэш — тайлы только в пределах городов.
const HOST = "https://tiles.openfreemap.org";
export const toOsh = (url) => (typeof url === "string" ? url.replace(HOST, "osh://tiles.openfreemap.org") : url);

function inCities(url) {
  const m = /\/(\d+)\/(\d+)\/(\d+)\.pbf/.exec(url);
  if (!m) return true; // стиль, tilejson, шрифты, значки — кэшируем всегда
  const [z, x, y] = m.slice(1).map(Number);
  if (z > 14) return false;
  return BOXES.some(([w, s, e, n]) => x >= lng2x(w, z) && x <= lng2x(e, z) && y >= lat2y(n, z) && y <= lat2y(s, z));
}

// адрес с версией (тайлы) или вечный (шрифты, значки) — раз скачали, сеть не ждём
const FOREVER = /\/planet\/[^/]+\/|\/fonts\/|\/sprites\//;
const STALE_AFTER_MS = 1500; // стиль и список тайлов: сеть медленнее — показываем прошлые, свежие лягут в кэш

export async function cachedFetch(url, signal) {
  const cache = offlineSupported() ? await caches.open(MAP_CACHE).catch(() => null) : null;
  const hit = cache && (await cache.match(url).catch(() => null));
  if (hit && FOREVER.test(url)) return hit;
  const net = fetch(url, { signal }).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    if (cache && inCities(url)) cache.put(url, r.clone()).catch(() => {});
    return r;
  });
  if (!hit) return net;
  return Promise.race([net.catch(() => hit), new Promise((res) => setTimeout(() => res(hit), STALE_AFTER_MS))]);
}

export function registerOshProtocol(maplibregl) {
  if (registerOshProtocol.done) return;
  registerOshProtocol.done = true;
  maplibregl.addProtocol("osh", async (params, abort) => {
    const url = params.url.replace(/^osh:\/\//, "https://");
    const r = await cachedFetch(url, abort.signal);
    if (params.type === "json") {
      const data = await r.json();
      // tilejson: адреса тайлов тоже через наш протокол
      if (Array.isArray(data.tiles)) data.tiles = data.tiles.map(toOsh);
      return { data };
    }
    if (params.type === "string") return { data: await r.text() };
    return { data: await r.arrayBuffer() };
  });
}

export function offlineMapSaved(cityId) {
  try {
    return localStorage.getItem(doneKey(cityId));
  } catch {
    return null;
  }
}

export const offlineSupported = () => typeof caches !== "undefined";

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

async function collectUrls([west, south, east, north]) {
  const urls = new Set();
  for (const name of STYLES) {
    const styleUrl = `https://tiles.openfreemap.org/styles/${name}`;
    urls.add(styleUrl);
    const style = await json(styleUrl);
    if (style.sprite) {
      for (const s of Array.isArray(style.sprite) ? style.sprite.map((x) => x.url) : [style.sprite]) {
        for (const suf of [".json", ".png", "@2x.json", "@2x.png"]) urls.add(s + suf);
      }
    }
    const fonts = new Set();
    for (const l of style.layers) {
      const f = l.layout?.["text-font"];
      if (Array.isArray(f) && f.every((x) => typeof x === "string")) fonts.add(f.join(","));
    }
    if (style.glyphs) {
      for (const f of fonts) for (const r of GLYPH_RANGES) urls.add(style.glyphs.replace("{fontstack}", encodeURIComponent(f)).replace("{range}", r));
    }
    for (const src of Object.values(style.sources)) {
      if (src.type !== "vector") continue;
      let tiles = src.tiles;
      if (!tiles && src.url) {
        urls.add(src.url);
        tiles = (await json(src.url)).tiles;
      }
      for (const tpl of tiles || []) {
        for (const z of ZOOMS) {
          for (let x = lng2x(west, z); x <= lng2x(east, z); x++) {
            for (let y = lat2y(north, z); y <= lat2y(south, z); y++) {
              urls.add(tpl.replace("{z}", z).replace("{x}", x).replace("{y}", y));
            }
          }
        }
      }
    }
  }
  return [...urls];
}

// onProgress(done, total, bytes). Возвращает { files, bytes }.
export async function downloadOshMap(city, onProgress) {
  if (!offlineSupported()) throw new Error("unsupported");
  const cache = await caches.open(MAP_CACHE);
  const urls = await collectUrls(city.bbox);
  let done = 0;
  let bytes = 0;
  let failed = 0;
  const queue = [...urls];
  async function worker() {
    while (queue.length) {
      const url = queue.shift();
      try {
        const hit = await cache.match(url);
        if (hit) {
          bytes += Number(hit.headers.get("content-length")) || 0;
        } else {
          const r = await fetch(url);
          if (r.ok) {
            const buf = await r.clone().arrayBuffer();
            bytes += buf.byteLength;
            await cache.put(url, r);
          } else failed++;
        }
      } catch {
        failed++;
      }
      done++;
      onProgress?.(done, urls.length, bytes);
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  if (failed > urls.length * 0.05) throw new Error("partial");
  try {
    localStorage.setItem(doneKey(city.id), new Date().toISOString());
  } catch {
    /* не страшно */
  }
  return { files: urls.length, bytes };
}
