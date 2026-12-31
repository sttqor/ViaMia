import assert from "node:assert/strict";
import test from "node:test";
import { CITIES } from "./cities.js";
import { lat2y, lng2x, offlineMaxZoom, offlineMb, OFFLINE_MIN_ZOOM } from "./tiles.js";

// карта скачана → вышла новая версия тайлов → карту открыли с сетью → сеть пропала
const HOST = "https://tiles.openfreemap.org";
const city = { id: "osh", bbox: [72.7, 40.45, 72.9, 40.6] };
const store = new Map();
const net = { version: "20261220", online: true, now: 0, peak: 0 };
const reply = (b) => new Response(typeof b === "string" ? b : JSON.stringify(b));

globalThis.caches = {
  open: async () => ({
    match: async (u) => store.get(u.url ?? u)?.clone(),
    put: async (u, r) => void store.set(u, r),
    keys: async () => [...store.keys()].map((url) => ({ url })),
    delete: async (r) => store.delete(r.url),
  }),
};
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.fetch = async (u) => {
  if (!net.online) throw new TypeError("offline");
  net.peak = Math.max(net.peak, ++net.now);
  await new Promise((r) => setTimeout(r));
  net.now--;
  if (u.includes("/styles/")) return reply({ layers: [], sources: { o: { type: "vector", url: `${HOST}/planet` } } });
  if (u.endsWith("/planet")) return reply({ tiles: [`${HOST}/planet/${net.version}/{z}/{x}/{y}.pbf`] });
  return reply(net.version);
};

// каждый импорт с новым «?» — новый запуск приложения
let run = 0;
const start = () => import(`./offlineMap.js?${++run}`);

async function tileNow(map) {
  const { tiles } = await (await map.cachedFetch(`${HOST}/planet`)).json();
  const r = await map.cachedFetch(tiles[0].replace("{z}", 12).replace("{x}", lng2x(72.8, 12)).replace("{y}", lat2y(40.52, 12)));
  return r.text();
}

test("офлайн-карта остаётся после выхода новой версии тайлов, повторная загрузка убирает старую", async () => {
  await (await start()).downloadOshMap(city);
  assert.ok(net.peak <= 4, `потоков ${net.peak}, условия OpenFreeMap — до 4`);

  net.version = "20261227";
  await (await (await start()).cachedFetch(`${HOST}/planet`)).json(); // открыли карту с сетью: запомнилась новая версия
  await new Promise((r) => setTimeout(r, 20));
  net.online = false;
  const map = await start();
  assert.equal(await tileNow(map), "20261220");

  net.online = true;
  await map.downloadOshMap(city);
  assert.deepEqual([...new Set([...store.keys()].map((u) => /planet\/(\d+)\//.exec(u)?.[1]).filter(Boolean))], ["20261227"]);
  net.online = false;
  assert.equal(await tileNow(await start()), "20261227");
});

test("загрузка любого города укладывается в условия OpenFreeMap, размер назван", () => {
  for (const c of CITIES) {
    let n = 0;
    const [w, s, e, north] = c.bbox;
    for (let z = OFFLINE_MIN_ZOOM; z <= offlineMaxZoom(c.bbox); z++) n += (lng2x(e, z) - lng2x(w, z) + 1) * (lat2y(s, z) - lat2y(north, z) + 1);
    assert.ok(n < 2900, `${c.id}: ${n} кусков`); // плюс шрифты и значки, предел 3000
    assert.ok(offlineMb(c.id) <= 50);
  }
});
