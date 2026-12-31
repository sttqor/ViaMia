import assert from "node:assert/strict";
import test from "node:test";
import { CITIES, inCity } from "./cities.js";
import { nearestTours, readyDays, takeDay, travel } from "./day-plan.js";
import { planRoute } from "./route-plan.js";
import { SELF_TOURS } from "./selfTours.js";

const of = (id) => SELF_TOURS.filter((x) => inCity(x, id));
const ids = (list) => list.map((x) => x.id);

test("в каждом городе есть готовый день; места не повторяются, до вечера успеваем", () => {
  for (const c of CITIES) {
    const days = readyDays(of(c.id));
    assert.ok(days.length >= 1, c.id);
    const all = ids(days.flat());
    assert.equal(new Set(all).size, all.length, c.id);
    for (const day of days) assert.ok(planRoute(day).totalMin <= 10 * 60, `${c.id}: ${ids(day)}`);
  }
});

test("обед — рядом, а не самый быстрый на машине", () => {
  const [day] = readyDays(of("osh"));
  assert.ok(ids(day).includes("self-shyrak"));
});

test("дальше трёх километров едем, а не идём", () => {
  const [a, b] = [{ lat: 42.4909, lng: 78.3936 }, { lat: 42.3371, lng: 78.2309 }];
  const leg = travel(a, b);
  assert.ok(leg.car && leg.km > 20 && leg.min < 60);
  assert.ok(!travel(a, { lat: 42.4974, lng: 78.3907 }).car);
});

test("готовый день не стирает свой маршрут, а пример заменяет", () => {
  const [a, b, c] = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(ids(takeDay([a], [b, c], ["a"])), ["b", "c"]);
  assert.deepEqual(ids(takeDay([a, b], [b, c], ["a"])), ["a", "b", "c"]);
});

test("«рядом с вами» — только если человек рядом", () => {
  const osh = of("osh");
  const near = nearestTours(osh, [72.7936, 40.5125]);
  assert.equal(near[0].tour.id, "self-plov");
  assert.ok(near[0].km < 1);
  assert.equal(nearestTours(osh, [13.4, 52.5])[0].km, null);
  assert.equal(nearestTours(osh, null)[0].km, null);
});
