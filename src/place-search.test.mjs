import { test } from "node:test";
import assert from "node:assert/strict";
import { CITIES } from "./cities.js";
import { placeMatches, searchStreets } from "./place-search.js";

test("улицы — только выбранного города: соседняя область и заграница не попадают", async (t) => {
  const street = (id, lng, lat, countrycode = "KG") => ({ properties: { osm_type: "W", osm_id: id, name: `улица ${id}`, countrycode }, geometry: { coordinates: [lng, lat] } });
  const features = [street(1, 75.3, 42.84), street(2, 74.6, 42.87), street(3, 76.0, 43.1, "KZ"), street(4, 72.8, 40.53)];
  let url = "";
  t.mock.method(globalThis, "fetch", async (u) => ((url = u), { ok: true, json: async () => ({ features }) }));
  const ids = async (id) => (await searchStreets("улица", undefined, CITIES.find((c) => c.id === id), CITIES)).map((s) => s.id);
  assert.deepEqual([await ids("chuy"), await ids("bishkek"), await ids("osh")], [["st-W1"], ["st-W2"], ["st-W4"]]);
  await searchStreets("улица", undefined, { id: "tokmok", lng: 75.3, lat: 42.84, bbox: null }, CITIES);
  assert.match(url, /bbox=75,42\.6/); // без рамки ищем вокруг центра, а не в Оше
});

test("нет сети — null, а не «улиц нет»; короткий запрос в сеть не ходит", async (t) => {
  const osh = CITIES.find((c) => c.id === "osh");
  const net = t.mock.method(globalThis, "fetch", async () => { throw new TypeError("Failed to fetch"); });
  assert.equal(await searchStreets("ленина", undefined, osh, CITIES), null);
  net.mock.mockImplementation(async () => ({ ok: false, status: 503 }));
  assert.equal(await searchStreets("ленина", undefined, osh, CITIES), null);
  assert.deepEqual(await searchStreets("ле", undefined, osh, CITIES), []);
  assert.equal(net.mock.callCount(), 2);
});

test("«кафе» и «кафешки» находят всю категорию, чужие — нет", () => {
  const cafe = { name: "Navat", cat: "food" };
  const atm = { name: "", cat: "atm" };
  assert.ok(placeMatches(cafe, "кафе", "Еда"));
  assert.ok(placeMatches(cafe, "кафешки", "Еда"));
  assert.ok(!placeMatches(atm, "кафе", "Деньги"));
  assert.ok(placeMatches(atm, "банкомат", "Деньги"));
  assert.ok(placeMatches({ name: "Ак-Буура", cat: "park" }, "ак-бу", "Парки"));
});
