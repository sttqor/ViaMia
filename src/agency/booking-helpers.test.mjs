import test from "node:test";
import assert from "node:assert/strict";
import { dayOsh, errorKey, logStatusKey } from "./booking-helpers.js";

test("ошибка базы называется словами, незнакомая — общей", () => {
  assert.equal(errorKey(new Error("guide_busy")), "ag.bk.guideBusy");
  assert.equal(errorKey({ message: "bad status change pending -> done" }), "ag.bk.changed");
  assert.equal(errorKey({ message: "guide_has_trips" }), "ag.g.hasTrips");
  assert.equal(errorKey({ message: "timeout" }), "ag.saveError");
  assert.equal(errorKey(undefined, "ag.tour.errSave"), "ag.tour.errSave");
});

test("журнал: день по Ошу и подписи статусов", () => {
  assert.equal(dayOsh("2026-12-30T20:00:00Z"), "2026-12-31");
  assert.equal(logStatusKey("booking_requests", "confirmed"), "ag.bk.confirmed");
  assert.equal(logStatusKey("tours", "paused"), "adm.log.paused");
});
