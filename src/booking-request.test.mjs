import { test } from "node:test";
import assert from "node:assert/strict";
import { bookingErrorText, guestsMax, isStaleTour, sameRequest } from "./booking/booking-request.js";
import { freshStatus } from "./booking/chat-state.js";

test("гостей не больше группы тура и не больше 10; у маршрута — по самому маленькому туру", () => {
  assert.equal(guestsMax([{ group: "до 4 человек" }]), 4);
  assert.equal(guestsMax([{ group: "до 20 человек" }]), 10);
  assert.equal(guestsMax([{ group: null }, { group: "Индивидуально" }]), 10);
  assert.equal(guestsMax([{ group: "до 8" }, { group: "2–6 человек" }, {}]), 6);
  assert.equal(guestsMax([]), 10);
});

test("повтор с тем же кодом: та же заявка — успех, поправленная — нет", () => {
  const row = { code: "OSH-1", tour_id: "t", date: "2027-01-05", guests: 2, start_time: null, name: "Аня", contact: "+996" };
  assert.ok(sameRequest(row, { ...row, id: "1", status: "pending" }));
  for (const change of [{ date: "2027-01-06" }, { guests: 3 }, { start_time: "09:00" }, { contact: "@anya" }])
    assert.equal(sameRequest({ ...row, ...change }, row), false);
});

test("текст ошибки заявки", () => {
  const f = { t: (k, v) => `${k}${v ? JSON.stringify(v) : ""}`, fmtDate: (d) => d, fmtDuration: (m) => `${m} мин` };
  const say = (message, extra) => bookingErrorText(Object.assign(new Error(message), extra), { group: "до 4" }, f);
  assert.equal(say("rate_limited:7"), 'booking.errRate{"t":"7 мин"}');
  assert.equal(say("already_sent", { sentDate: "2027-01-05" }), 'booking.errSent{"date":"2027-01-05"}');
  assert.equal(say("too_many_guests"), 'booking.errGuests{"n":4}');
  assert.equal(say("price_changed"), "booking.errPrice");
  assert.equal(say('duplicate key value violates unique constraint "booking_no_dup"'), "booking.errDup");
  assert.equal(say("Failed to fetch"), null);
  assert.ok(isStaleTour(new Error("too_many_guests")) && !isStaleTour(new Error("booking_no_dup")));
});

test("статус брони идёт только вперёд: из двух ответов верим позднему", () => {
  assert.equal(freshStatus("pending", "confirmed"), "confirmed");
  assert.equal(freshStatus("confirmed", "cancelled"), "cancelled");
  assert.equal(freshStatus("cancelled", "confirmed"), "cancelled");
  assert.equal(freshStatus(undefined, "pending"), "pending");
  assert.equal(freshStatus(undefined, null), undefined);
});
