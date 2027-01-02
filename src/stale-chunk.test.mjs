import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { claimReload, isBrokenDeploy, isStaleChunk, reloadOnUpdate } from "./stale-chunk.js";

const setup = (onLine = true) => {
  const box = new Map();
  Object.defineProperty(globalThis, "navigator", { value: { onLine }, configurable: true });
  globalThis.sessionStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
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
