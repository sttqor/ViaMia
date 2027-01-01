import test from "node:test";
import assert from "node:assert/strict";
import { bookingTabs, byDay, emptyKey, filterBookings, guestsByDay, lastDay, tripSeats, waitOf } from "./booking-filter.js";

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

test("цифра — на той вкладке, где лежит непрочитанное; «Все» — только про завершённые", () => {
  const labels = (unread) => bookingTabs(list, unread, TODAY, (k) => k.slice(6)).map((x) => x.label);
  assert.deepEqual(labels({}), ["new · 1", "now", "soon", "all"]);
  assert.deepEqual(labels({ later: 2, today: 1, pending: 1 }), ["new · 1", "now · 1", "soon · 2", "all"]);
  assert.deepEqual(labels({ done: 3 }), ["new · 1", "now", "soon", "all · 3"]);
});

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

test("календарь выездов: по дням с числом гостей", () => {
  const list = [{ date: "2027-01-03", guests: 2 }, { date: "2027-01-03", guests: 5 }, { date: "2027-01-05", guests: 1 }];
  assert.deepEqual(byDay(list).map((d) => [d.date, d.items.length, d.guests]), [["2027-01-03", 2, 7], ["2027-01-05", 1, 1]]);
});

test("поездки гида: многодневная видна во все свои дни, гости одного дня складываются", () => {
  const list = [{ date: "2026-12-31", guests: 2, tour: { duration: "3 дня" } }, { date: "2027-01-02", guests: 3, tour: { duration: "180" } }, { date: "2027-01-05", guests: 1, tour: null }];
  assert.deepEqual(guestsByDay(list), { "2026-12-31": 2, "2027-01-01": 2, "2027-01-02": 5, "2027-01-05": 1 });
});

test("места на выезде: считаем подтверждённых на тот же тур, день и время", () => {
  const trip = { tour_id: "t", date: "2027-01-03", start_time: "09:00", tour: { group_size: "до 12 человек" } };
  const list = [{ ...trip, status: "confirmed", guests: 4 }, { ...trip, status: "confirmed", guests: 3 }, { ...trip, status: "pending", guests: 2 }, { ...trip, status: "confirmed", guests: 9, start_time: "14:00" }];
  assert.deepEqual(tripSeats(list, trip), { n: 7, max: 12 });
  assert.equal(tripSeats(list, { ...trip, tour: {} }), null);
  assert.deepEqual(tripSeats([], trip), { n: 0, max: 12 });
  // два гида на один выезд — две группы
  const two = [{ ...trip, status: "confirmed", guests: 10, guide_id: "g1" }, { ...trip, status: "confirmed", guests: 9, guide_id: "g2" }, { ...trip, status: "confirmed", guests: 2, guide_id: "g1" }];
  assert.deepEqual(tripSeats(two, trip), { n: 21, max: 24 });
});

test("заявка ждёт ответа: молчим первый час, потом говорим, сколько осталось", () => {
  const now = Date.parse("2027-01-02T12:00:00Z");
  const b = (created_at, rest) => ({ status: "pending", agency_id: "a", created_at, ...rest });
  assert.equal(waitOf(b("2027-01-02T11:30:00Z"), now), null);
  assert.deepEqual(waitOf(b("2027-01-02T09:00:00Z"), now), { h: 3, left: 21 });
  assert.equal(waitOf(b("2027-01-02T09:00:00Z", { status: "confirmed" }), now), null);
  assert.equal(waitOf(b("2027-01-02T09:00:00Z", { agency_id: null }), now), null);
});
