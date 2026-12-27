import test from "node:test";
import assert from "node:assert/strict";
import { emptyKey, filterBookings, lastDay } from "./booking-filter.js";

const TODAY = "2026-12-31";
const b = (id, date, status = "confirmed", tour = { duration: "180" }) => ({ id, date, status, tour });
const list = [
  b("later", "2027-01-05"),
  b("today", TODAY),
  b("yesterday", "2026-12-30"),
  b("day2of3", "2026-12-30", "confirmed", { duration: "3 дня" }),
  b("ended", "2026-12-28", "confirmed", { duration: "3 дня" }),
  b("pending", TODAY, "pending"),
  b("done", TODAY, "done"),
  b("noTour", TODAY, "confirmed", null),
  b("tomorrow", "2027-01-01"),
];
const ids = (f) => filterBookings(list, f, TODAY).map((x) => x.id);

test("«сейчас» — подтверждённые: сегодня и многодневные, пока не кончились", () => {
  assert.deepEqual(ids("now"), ["day2of3", "today", "noTour"]);
});

test("«скоро» — с завтрашнего дня по порядку, «новые» — ждут ответа, «все» — без изменений", () => {
  assert.deepEqual(ids("soon"), ["tomorrow", "later"]);
  assert.deepEqual(ids("new"), ["pending"]);
  assert.equal(ids("all").length, list.length);
});

test("последний день считается через границу года и по дням программы", () => {
  assert.equal(lastDay(b("x", "2026-12-30", "confirmed", { duration: "3 дня" })), "2027-01-01");
  const itinerary = [{ time: "", title: "День 1 — Гора" }, { time: "", title: "День 2 — Базар" }];
  assert.equal(lastDay(b("x", TODAY, "confirmed", { duration: "120", itinerary })), "2027-01-01");
});

test("пустой список называет свою вкладку", () => {
  assert.equal(emptyKey("now", 5), "ag.bk.emptyNow");
  assert.equal(emptyKey("new", 0), "ag.bk.empty");
});
