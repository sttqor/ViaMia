import assert from "node:assert/strict";
import test from "node:test";
import { startTimes } from "./start-times.js";

test("время начала из пункта «Старт в …»", () => {
  assert.deepEqual(startTimes({ highlights: ["Вт, ср", "Старт в 9:00 и 16:00"] }), ["09:00", "16:00"]);
  assert.deepEqual(startTimes({ highlights: ["Start at 11:00"] }), ["11:00"]);
});
test("чужое время и пустое описание не мешают", () => {
  assert.deepEqual(startTimes({ highlights: ["Обед в 13:00"] }), []);
  assert.deepEqual(startTimes({ highlights: ["Старт в 25:00"] }), []);
  assert.deepEqual(startTimes({}), []);
});
