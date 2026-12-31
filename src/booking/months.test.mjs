import assert from "node:assert/strict";
import test from "node:test";
import { upcomingDates } from "../data.js";
import { monthsOf } from "./months.js";

test("«сегодня» — по Ошу в любом поясе гостя, и в час перевода часов; 29 февраля на месте", (t) => {
  const tz = process.env.TZ;
  t.after(() => { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; });
  t.mock.timers.enable({ apis: ["Date"] });
  for (const zone of ["Asia/Bishkek", "America/Santiago", "Africa/Cairo", "Australia/Sydney", "Pacific/Pago_Pago"]) {
    process.env.TZ = zone;
    for (const now of ["2027-04-03T17:59:00Z", "2027-04-03T18:00:00Z", "2027-10-28T18:00:00Z", "2028-02-28T18:00:00Z"]) {
      t.mock.timers.setTime(Date.parse(now));
      assert.equal(upcomingDates(1)[0].key, new Date(Date.parse(now) + 6 * 3600_000).toISOString().slice(0, 10), `${zone} ${now}`);
    }
    assert.equal(upcomingDates(1)[0].key, "2028-02-29");
  }
});

test("лента — год вперёд: база принимает не дальше 365 дней, месяц стоит на своём первом дне", () => {
  const dates = upcomingDates();
  assert.equal(dates.length, 365);
  assert.equal(new Set(dates.map((d) => d.key)).size, 365);
  const months = monthsOf(dates);
  for (const m of months) assert.ok(dates[m.at].key.startsWith(m.key) && (m.at === 0 || dates[m.at].key.endsWith("-01")));
  assert.ok(months.length === 12 || (months.length === 13 && months[12].again));
  assert.equal(months.filter((m) => m.again).length, months.length - 12);
});
