import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarUrl, icsText, payRows } from "./trip-time.js";

const settings = { t: (k, v) => (v?.when ? `${k} ${v.when}` : k), money: (x) => `${x}$`, fmtWhen: (d) => d.toISOString() };
const NOW = Date.UTC(2027, 0, 10, 0);
const values = (b) => payRows(b, settings, NOW).map((r) => r[1]);

test("строки перед заявкой: сейчас, бронь, на месте, до когда отменить", () => {
  assert.deepEqual(values({ total: 100, fee: 10, date: "2027-01-15", startTime: "09:00" }), ["pay.nothing", "≈ 10$", "100$", "pay.until 2027-01-14T03:00:00.000Z"]);
  assert.deepEqual(values({ total: 100, fee: 10, date: "2027-01-10", startTime: "18:00" }).at(-1), "pay.late");
  assert.deepEqual(values({ total: 100, fee: null, date: "2027-01-15", freeCancel: true }), ["pay.nothing", "100$", "pay.cancel24"]);
  assert.deepEqual(values({ total: null, fee: null, date: "2027-01-15" }), ["pay.nothing", "price.request"]);
});

test("событие календаря: время встречи главнее времени тура, запятые экранированы, без времени — нет", () => {
  const booking = { code: "OSH-1", date: "2027-01-15", startTime: "09:00", exp: { duration: "2 часа" } };
  const exp = { title: "Горы, день 1", meeting: "Отель; вход", lat: 40.5, lng: 72.8 };
  const ics = icsText(booking, exp, "2027-01-15T04:30:00Z", NOW);
  assert.match(ics, /DTSTART:20270115T043000Z\r\nDTEND:20270115T063000Z/);
  assert.match(ics, /SUMMARY:Горы\\, день 1\r\nLOCATION:Отель\\; вход/);
  assert.match(icsText(booking, exp, null, NOW), /DTSTART:20270115T030000Z/);
  assert.equal(icsText({ ...booking, startTime: null }, exp, null, NOW), null);
  assert.ok(!calendarUrl(booking, exp, null).includes("OSH-1"));
});
