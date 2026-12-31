import assert from "node:assert/strict";
import { test } from "node:test";
import { watchLostTiles } from "./lost-tiles.js";

const tick = (ms = 12) => new Promise((done) => setTimeout(done, ms));
const fakeMap = () => {
  const on = {};
  const asked = [];
  return { on: (type, fn) => (on[type] = fn), fire: (type, e) => on[type](e), getSource: () => ({}), refreshTiles: (_, tiles) => asked.push(tiles), asked };
};
const lostTile = (x, message = "Failed to fetch") => ({ sourceId: "s", error: new Error(message), tile: { tileID: { canonical: { x, y: 2, z: 3 } } } });

test("пропавшие куски карты просим снова, но только когда сеть ожила", async () => {
  const map = fakeMap();
  let alive = false;
  watchLostTiles(map, "s", async () => alive, 2);
  map.fire("error", lostTile(1));
  map.fire("error", lostTile(2));
  await tick();
  assert.deepEqual(map.asked, []);
  alive = true;
  await tick();
  assert.deepEqual(map.asked, [[{ x: 1, y: 2, z: 3 }, { x: 2, y: 2, z: 3 }]]);
});

test("ошибку сервера и чужой источник не повторяем, закрытую карту не трогаем", async () => {
  const map = fakeMap();
  watchLostTiles(map, "s", async () => true, 2);
  map.fire("error", lostTile(1, "404"));
  map.fire("error", { ...lostTile(1), sourceId: "other" });
  await tick();
  map.fire("error", lostTile(1));
  map.fire("remove");
  await tick();
  assert.deepEqual(map.asked, []);
});
