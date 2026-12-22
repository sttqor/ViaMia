import { test } from "node:test";
import assert from "node:assert/strict";
import { cardShapes, editSpots, splitTrips, toursDone } from "./profile-card.js";
import { beenCount, beenId, canCheckIn, savedPlaceCount, savedPlaceId } from "./place-card.js";

const today = "2026-12-22";
const b = (status, date, createdAt) => ({ status, date, createdAt });

test("пройденные туры: только подтверждённые с прошедшей датой и завершённые", () => {
  const list = [b("confirmed", "2026-12-20"), b("confirmed", today), b("done", today), b("cancelled", "2026-12-01"), b("pending", "2026-12-01"), b("expired", "2026-12-01"), b(undefined, "2026-12-01")];
  assert.equal(toursDone(list, today), 2);
});

test("поездки: сегодня и позже — предстоящие, история — свежие сверху", () => {
  const { upcoming, history } = splitTrips([b("confirmed", today, "1"), b(undefined, "2027-01-01", "2"), b("done", "2026-12-01", "3"), b("cancelled", "2027-01-01", "4")], today);
  assert.deepEqual(upcoming.map((x) => x.createdAt), ["1", "2"]);
  assert.deepEqual(history.map((x) => x.createdAt), ["4", "3"]);
});

test("«отметиться» не смешивается с сохранёнными местами и работает только рядом", () => {
  const p = { id: "n1", lng: 72.7985, lat: 40.5283 };
  const saved = new Set(["tour-1", savedPlaceId(p), beenId(p)]);
  assert.equal(beenCount(saved), 1);
  assert.equal(savedPlaceCount(saved), 1);
  assert.equal(canCheckIn(p, [72.7995, 40.5283]), true); // ~85 м
  assert.equal(canCheckIn(p, [72.803, 40.5283]), false); // ~380 м
});

test("карточка: длинное имя обрезается и мельчает, пустое не роняет", () => {
  const texts = (name) => cardShapes({ name, since: "", photo: null, stats: [[1, "тур"]] }).filter(([tag]) => tag === "text").map(([, a]) => a);
  const long = texts("Абдурахманова Гульзада Эсенбековна").find((a) => a.value.endsWith("…"));
  assert.equal([...long.value].length, 24);
  assert.equal(long.fontSize, 18);
  assert.doesNotThrow(() => texts(""));
  for (const name of ["", "Ая", "Абдурахманова Гульзада Эсенбековна"]) {
    const [left, , width] = editSpots(name).name; // место нажатия не вылезает за карточку
    assert.ok(left > 0 && left + width < 1);
  }
});
