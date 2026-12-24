import test from "node:test";
import assert from "node:assert/strict";
import { dayCount, planDays, tourLength } from "./tour-plan.js";

const plan = [
  { time: "", title: "День 1 — Гора" },
  { time: "09:00", title: "Встреча" },
  { time: "", title: "Day 2: Bazaar" },
  { time: "", title: "Обед" },
  { time: "", title: "3-күн" },
];

test("делит программу по дням", () => {
  assert.deepEqual(planDays(plan).map((d) => [d.label, d.title, d.items.length]), [["День 1", "Гора", 1], ["Day 2", "Bazaar", 1], ["3-күн", "", 0]]);
});

test("программа без дней — одна группа без названия", () => {
  assert.deepEqual(planDays([{ time: "10:00", title: "День 1 в музее" }]).map((d) => [d.label, d.items.length]), [["", 1]]);
  assert.deepEqual(planDays(undefined), []);
});

test("длительность — по дням программы, если их больше одного", () => {
  assert.equal(dayCount(plan), 3);
  assert.equal(tourLength({ duration: 600, itinerary: plan }), 3 * 1440);
  assert.equal(tourLength({ duration: 120, itinerary: [] }), 120);
  assert.equal(tourLength({ duration: 4 * 1440, itinerary: plan }), 4 * 1440);
});
