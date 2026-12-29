import test from "node:test";
import assert from "node:assert/strict";
import { routePoints } from "./route-focus.js";

const a = { lng: 72.8, lat: 40.5, label: "Базар" };
const b = { lng: 72.79, lat: 40.53, label: "Сулайман-Тоо" };

test("старт от центра виден отдельной точкой, цель — последняя остановка", () => {
  const pts = routePoints({ start: [72.81, 40.51], startIsMe: false, stops: [a, b] });
  assert.deepEqual(pts.map((p) => p.kind), ["start", "stop", "end"]);
  assert.deepEqual(pts.map((p) => p.n), ["", "1", "2"]);
  assert.equal(pts[2].label, "Сулайман-Тоо");
});

test("старт «я» не дублируется, нет маршрута — нет точек", () => {
  assert.deepEqual(routePoints({ start: [72.81, 40.51], startIsMe: true, stops: [a] }).map((p) => p.kind), ["end"]);
  assert.deepEqual(routePoints(null), []);
});
