import { test } from "node:test";
import assert from "node:assert/strict";
import { closedNote, hoursRow } from "./walk-hours.js";
import { fetchRoute, keepDay, keptDay } from "./routing.js";

const t = (k, v) => (v ? `${k} ${v.time}` : k);
const museum = { id: "self-history-museum" }; // Tu-Su 10:00-18:00
const FRIDAY = Date.UTC(2027, 0, 1, 6); // 12:00 в Оше
const MONDAY = Date.UTC(2027, 0, 4, 6);

test("закрыто к приходу: рано, выходной; открыто или часов не знаем — молчим", () => {
  assert.equal(closedNote(museum, 9 * 60, t, FRIDAY), "day.closed · 10:00–18:00");
  assert.equal(closedNote(museum, 12 * 60, t, FRIDAY), null);
  assert.equal(closedNote(museum, 12 * 60, t, MONDAY), "day.closed · map.open.dayOff");
  assert.equal(closedNote({ id: "self-kochkor" }, 0, t, FRIDAY), null);
  assert.deepEqual(hoursRow(museum, t, "ru", FRIDAY), [["map.poi.hours", "map.open.until 18:00"]]);
});

test("взятый день открывается без сети; человек далеко от первой точки — направление, а не дорога", async (ctx) => {
  const box = new Map();
  globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  const day = [[72.8, 40.52], [72.81, 40.53]];
  const net = ctx.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => ({ code: "Ok", routes: [{ geometry: { coordinates: day }, distance: 1500, duration: 900, legs: [{ steps: [] }] }] }) }));
  assert.equal(keptDay(day, "foot"), false);
  await keepDay(day, "foot");
  assert.equal(keptDay(day, "foot"), true);
  net.mock.mockImplementation(async () => { throw new TypeError("Failed to fetch"); });
  const near = await fetchRoute([[72.8005, 40.52], ...day], "foot");
  assert.deepEqual([near.approx, near.legs.length, near.coords.length], [false, 2, 3]);
  const far = await fetchRoute([[72.9, 40.52], ...day], "foot");
  assert.deepEqual([far.approx, far.duration, far.coords.length], [true, null, 3]);
  await assert.rejects(keepDay([[1, 1], [2, 2]], "foot"));
  delete globalThis.localStorage;
});
