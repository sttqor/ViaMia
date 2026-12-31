import assert from "node:assert/strict";
import test from "node:test";
import { CITIES, inCity } from "./cities.js";
import { readyDays } from "./day-plan.js";
import { SELF_TOURS } from "./selfTours.js";
import { NO_FILTER, filterChips, filterTours, inSeason, walkFacts } from "./tour-filter.js";

const byId = (id) => SELF_TOURS.find((x) => x.id === `self-${id}`);
const JANUARY = 0;
const JULY = 6;

test("фильтр по времени и «легко»; лишний фильтр не прячет список", () => {
  const kul = SELF_TOURS.filter((x) => inCity(x, "issyk-kul"));
  assert.deepEqual(filterTours(kul, NO_FILTER), kul);
  const easyShort = filterTours(kul, { length: "short", easy: true });
  assert.ok(easyShort.length > 0 && easyShort.length < kul.length);
  assert.ok(easyShort.every((x) => walkFacts(x).level === 1));
  assert.deepEqual(filterTours(kul, { length: "day", easy: false }).map((x) => x.id), ["self-ala-kul"]);
  const one = [byId("ala-too")];
  assert.deepEqual(filterChips(one), { lengths: [], easy: false });
  assert.deepEqual(filterTours(one, { length: "day", easy: true }), one);
});

test("зимой Сон-Куль в готовый день не попадает, а летом — да; дни есть у всех городов круглый год", () => {
  const naryn = SELF_TOURS.filter((x) => inCity(x, "naryn"));
  const has = (month) => readyDays(naryn, 2, month).flat().some((x) => x.id === "self-son-kul");
  assert.ok(!has(JANUARY) && has(JULY));
  assert.ok(!inSeason(byId("saimaluu-tash"), JANUARY));
  for (const c of CITIES) assert.ok(readyDays(SELF_TOURS.filter((x) => inCity(x, c.id)), 2, JANUARY).length > 0, c.id);
});
