import test from "node:test";
import assert from "node:assert/strict";
import { durationMinutes } from "./i18n.js";
import { fromRow, toRow } from "./agency/tour-form.js";

test("длительность: число минут текстом и слова читаются одинаково", () => {
  assert.equal(durationMinutes("150"), 150);
  assert.equal(durationMinutes("2 часа"), 120);
  assert.equal(durationMinutes("3 дня"), 4320);
});
test("правка тура не меняет длительность, записанную словами", () => {
  assert.equal(toRow(fromRow({ duration: "2 часа" }), "draft").duration, "120");
  assert.equal(toRow(fromRow({ duration: "100" }), "draft").duration, "100");
});
