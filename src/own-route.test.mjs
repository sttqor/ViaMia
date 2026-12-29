import test from "node:test";
import assert from "node:assert/strict";
import { OWN_MAX, addStop, moveStop, removeStop, withStops } from "./own-route.js";

const [a, b, c] = ["a", "b", "c"].map((label, i) => ({ lng: 72 + i, lat: 40, label }));

test("точки: добавить до предела, убрать, переставить", () => {
  assert.deepEqual(addStop([a], b), [a, b]);
  const full = Array(OWN_MAX).fill(a);
  assert.equal(addStop(full, b), full);
  assert.deepEqual(removeStop([a, b, c], 1), [a, c]);
  assert.deepEqual(moveStop([a, b, c], 2, -1), [a, c, b]);
  const same = [a, b];
  assert.equal(moveStop(same, 0, -1), same);
  assert.equal(moveStop(same, 1, 1), same);
});

test("линия живёт, пока есть из чего вести; обычный маршрут не трогаем", () => {
  const r = { build: true, start: null, stops: [a, b], data: { coords: [1, 2] }, rerouted: [1, 1] };
  assert.deepEqual(withStops(r, [a, b, c]), { ...r, stops: [a, b, c], rerouted: null, loading: true });
  assert.equal(withStops(r, [a]).data, null);
  assert.equal(withStops(r, [a]).loading, false);
  assert.equal(withStops({ ...r, start: [72, 40] }, [a]).loading, true);
  const plain = { ...r, build: false };
  assert.equal(withStops(plain, [a]), plain);
});
