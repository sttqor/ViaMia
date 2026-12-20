import assert from "node:assert/strict";
import { test } from "node:test";
import { claimReload, isStaleChunk } from "./stale-chunk.js";

const setup = (onLine = true) => {
  const box = new Map();
  Object.defineProperty(globalThis, "navigator", { value: { onLine }, configurable: true });
  globalThis.sessionStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
};

test("узнаёт пропавший кусок кода в Safari и Chrome, но не обычную ошибку", () => {
  assert.ok(isStaleChunk(new TypeError("Importing a module script failed.")));
  assert.ok(isStaleChunk(new TypeError("Failed to fetch dynamically imported module: https://x/assets/OshMap-1.js")));
  assert.ok(!isStaleChunk(new TypeError("Cannot read properties of null")));
});

test("перезагружает один раз, второй раз подряд — нет", () => {
  setup();
  assert.equal(claimReload(1_000_000), true);
  assert.equal(claimReload(1_030_000), false);
  assert.equal(claimReload(1_100_000), true);
});

test("без интернета не перезагружает", () => {
  setup(false);
  assert.equal(claimReload(1_000_000), false);
});
