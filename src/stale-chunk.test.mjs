import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { claimReload, isBrokenDeploy, isStaleChunk, reloadFresh, reloadOnUpdate, takeReopen } from "./stale-chunk.js";

const setup = (onLine = true) => {
  const box = new Map();
  Object.defineProperty(globalThis, "navigator", { value: { onLine }, configurable: true });
  globalThis.sessionStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) };
};

test("узнаёт пропавший кусок кода в Safari и Chrome, но не обычную ошибку", () => {
  assert.ok(isStaleChunk(new TypeError("Importing a module script failed.")));
  assert.ok(isStaleChunk(new TypeError("Failed to fetch dynamically imported module: https://x/assets/OshMap-1.js")));
  assert.ok(isStaleChunk(new Error("Unable to preload CSS for /assets/OshMap-1.css")));
  assert.ok(!isStaleChunk(new TypeError("Cannot read properties of null")));
});

test("перезагружает один раз, второй раз подряд — нет", () => {
  setup();
  assert.equal(claimReload(1_000_000), true);
  assert.equal(claimReload(1_030_000), false);
  assert.equal(claimReload(1_100_000), true);
});

test("отчёт о пропавшем куске — только когда сеть есть и перезагрузка не помогла", async () => {
  const real = globalThis.fetch;
  const net = (fn) => (globalThis.fetch = fn);
  setup();
  net(async () => ({ ok: true }));
  assert.equal(await isBrokenDeploy(1_000_000), false); // ещё не перезагружали
  claimReload(1_000_000);
  assert.equal(await isBrokenDeploy(1_010_000), true);
  net(async () => Promise.reject(new TypeError("Load failed")));
  assert.equal(await isBrokenDeploy(1_010_000), false); // сети нет
  globalThis.fetch = real;
});

test("после своей перезагрузки открывает ту вкладку, которую нажали, и только один раз", async () => {
  setup();
  globalThis.window = { location: { reload() {} } };
  await reloadFresh("map");
  delete globalThis.window;
  assert.equal(takeReopen(), "map");
  assert.equal(takeReopen(), null);
});

// «файла нет», запомненное браузером, не даёт поставить новую версию: имя вернулось, а браузер сервер уже не спрашивает
test("сервер не велит надолго запоминать ответы о файлах сборки", () => {
  const { headers, rewrites } = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.ok(!headers.some((h) => h.headers.some((x) => x.key.toLowerCase() === "cache-control")));
  // пропавший файл — честное 404, а не index.html вместо кода; /assets/ — у вкладок, открытых до переезда
  const page = new RegExp(`^${rewrites[0].source}$`);
  assert.ok(page.test("/t/self-sulaiman") && !page.test("/files/OshMap-1.js") && !page.test("/assets/OshMap-1.js"));
});

test("без интернета не перезагружает", () => {
  setup(false);
  assert.equal(claimReload(1_000_000), false);
});

test("новая версия: перезагружает, только если был старый воркер и человек ещё ничего не нажал", () => {
  const run = (controller, hasBeenActive) => {
    Object.defineProperty(globalThis, "navigator", { value: { userActivation: { hasBeenActive } }, configurable: true });
    const sw = Object.assign(new EventTarget(), { controller });
    let reloads = 0;
    reloadOnUpdate(sw, () => reloads++);
    sw.dispatchEvent(new Event("controllerchange"));
    return reloads;
  };
  assert.equal(run({}, false), 1);
  assert.equal(run({}, true), 0);
  assert.equal(run(null, false), 0);
});

test("движок карты не тянет код приложения: имя его файла не меняется с выкладкой, открытая вкладка его находит", () => {
  const code = readFileSync(new URL("./map-engine.js", import.meta.url), "utf8");
  assert.doesNotMatch(code, /from\s*["']\./);
});
