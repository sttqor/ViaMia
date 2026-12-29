import test from "node:test";
import assert from "node:assert/strict";
import { hoursLeft, matchBooking } from "./agency/booking-helpers.js";
import { moveItem } from "./agency/tour-form.js";

test("перетащенное фото встаёт на место того, на которое бросили", () => {
  assert.deepEqual(moveItem(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
  assert.deepEqual(moveItem(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
});

test("заявка сгорает через сутки, меньше часа не показываем", () => {
  const now = Date.parse("2026-12-26T12:00:00Z");
  assert.equal(hoursLeft("2026-12-26T06:00:00Z", now), 18);
  assert.equal(hoursLeft("2026-12-25T12:20:00Z", now), 1);
  assert.equal(hoursLeft("2026-12-25T10:00:00Z", now), 1);
});

test("поиск заявки: имя, тур, код, контакт; пустые поля не мешают", () => {
  const b = { name: "Anna", tour: { title: "Базар Жайма" }, code: "K7M2QX", contact: null };
  for (const q of ["", " anna ", "жайма", "k7m"]) assert.ok(matchBooking(b, q), q);
  assert.equal(matchBooking(b, "ольга"), false);
});
