import assert from "node:assert/strict";
import test from "node:test";
import { upcomingDates } from "../data.js";
import { monthsOf } from "./months.js";

test("лента — год вперёд: база принимает не дальше 365 дней, месяц стоит на своём первом дне", () => {
  const dates = upcomingDates();
  assert.equal(dates.length, 365);
  assert.equal(new Set(dates.map((d) => d.key)).size, 365);
  const months = monthsOf(dates);
  for (const m of months) assert.ok(dates[m.at].key.startsWith(m.key) && (m.at === 0 || dates[m.at].key.endsWith("-01")));
  assert.ok(months.length === 12 || (months.length === 13 && months[12].again));
  assert.equal(months.filter((m) => m.again).length, months.length - 12);
});
