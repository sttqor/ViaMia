import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { CAT_GROUPS, inCat, instaUrl, nearPlaces, openStatus, parseHours, phones, savedPlaces, splitCredit, tourInCat, weekRows } from "./place-card.js";

// 2024-01-01 — понедельник; время Оша = UTC+6
const osh = (day, h, m = 0) => Date.UTC(2024, 0, day, h - 6, m);
const PLACES = JSON.parse(readFileSync(new URL("./places-osm.json", import.meta.url), "utf8"));

test("открыто и закрыто: обед, выходной, после полуночи", () => {
  const bank = "Mo-Fr 09:00-12:00, 13:00-17:00; Sa-Su off";
  assert.deepEqual(openStatus(bank, osh(1, 10)), { open: true, time: "12:00" });
  assert.deepEqual(openStatus(bank, osh(1, 12, 30)), { open: false, time: "13:00" });
  assert.deepEqual(openStatus(bank, osh(5, 18)), { open: false, time: "09:00", day: 0 });
  const bar = "Mo-Sa 13:00-05:00";
  assert.deepEqual(openStatus(bar, osh(2, 3)), { open: true, time: "05:00" });
  assert.deepEqual(openStatus(bar, osh(1, 3)), { open: false, time: "13:00" }); // вс — выходной, ночь на пн закрыта
  assert.deepEqual(openStatus("Mo-Su 08:00-24:00", osh(1, 23, 59)), { open: true, time: "00:00" });
  assert.equal(openStatus("24/7", osh(3, 4)).always, true);
});

test("непонятный график не превращаем в «открыто»", () => {
  for (const s of ["sunrise-sunset", "Mo-Fr", "by appointment", "PH off", "09:00+", "25:00-26:00", "", undefined]) assert.equal(openStatus(s), null, s);
});

test("все графики из выгрузки разбираются", () => {
  for (const p of PLACES) if (p.hours) assert.ok(parseHours(p.hours), p.hours);
});

test("неделя склеивает одинаковые дни, выходной — null", () => {
  const rows = weekRows("Mo-Fr 09:00-18:00; Sa 10:00-15:00", "ru");
  assert.deepEqual(rows.map((r) => r.text), ["09:00–18:00", "10:00–15:00", null]);
  assert.equal(rows[0].days, "пн–пт");
});

test("телефоны, instagram, рядом и избранное", () => {
  assert.deepEqual(phones({ phone: "+996 312 610 061;6111" }), ["+996 312 610 061", "6111"]);
  assert.deepEqual(phones({}), []);
  assert.equal(instaUrl({ insta: "x/../y?z" }), null);
  const list = [
    { id: "a", cat: "cafe", name: "", lng: 72.8, lat: 40.53 },
    { id: "b", cat: "cafe", name: "Далеко", lng: 72.9, lat: 40.53 },
    { id: "c", cat: "food", name: "Близко", lng: 72.81, lat: 40.53 },
    { id: "d", cat: "atm", name: "Банк", lng: 72.8, lat: 40.53 },
  ];
  assert.deepEqual(nearPlaces(list, "all", [72.8, 40.53]).map((p) => p.id), ["c", "b", "a"]);
  assert.deepEqual(nearPlaces(list, "atm", [72.8, 40.53]).map((p) => p.id), ["d"]);
  assert.deepEqual(savedPlaces(new Set(["place:b", "self-center"]), list).map((p) => p.id), ["b"]);
});

test("фото: место есть на карте, указаны автор и лицензия", () => {
  const photos = JSON.parse(readFileSync(new URL("./place-photos.json", import.meta.url), "utf8"));
  const dir = new URL("../supabase/migrations/", import.meta.url); // места остальных городов лежат в миграциях
  const others = readdirSync(dir).filter((f) => f.endsWith("_places.sql")).flatMap((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8").split("$places$")[1]));
  const ids = new Set([...PLACES, ...others].map((p) => p.id));
  for (const [id, photo] of Object.entries(photos)) {
    assert.ok(ids.has(id), id);
    assert.match(photo.by, /^.+ · (CC|FAL|Public)/);
    assert.match(photo.src, /^https:\/\/[a-z]+\.wikimedia\.org\//);
  }
});

test("автор фото — отдельной подписью на любом языке, без автора список целый", () => {
  const raw = { highlights: ["Скалы", "Фото для примера: Имя, CC0"] };
  assert.deepEqual(splitCredit(raw, ["Rocks", "Sample photo: Name, CC0"]), { points: ["Rocks"], credit: "Sample photo: Name, CC0" });
  assert.deepEqual(splitCredit({ highlights: ["Скалы"] }, ["Rocks"]), { points: ["Rocks"], credit: null });
  assert.deepEqual(splitCredit({}, undefined), { points: [], credit: null });
});

test("быстрые кнопки карты: группы, избранное, каждая категория куда-то попала", () => {
  const cafe = { id: "a", cat: "cafe", name: "А", lng: 72.8, lat: 40.53 };
  const atm = { id: "b", cat: "atm", name: "Б", lng: 72.8, lat: 40.53 };
  const saved = new Set(["place:b", "t1"]);
  const tour = { id: "self-x" };
  assert.deepEqual(["all", "tours", "eat", "saved"].map((cat) => tourInCat(tour, cat, saved)), [true, true, false, false]);
  assert.equal(tourInCat(tour, "saved", new Set(["self-x"])), true);
  assert.deepEqual([inCat(cafe, "eat", saved), inCat(atm, "eat", saved), inCat(atm, "need", saved), inCat(cafe, "cafe", saved), inCat(cafe, "all", saved)], [true, false, true, true, true]);
  assert.deepEqual(nearPlaces([cafe, atm], "saved", [72.8, 40.53], saved).map((p) => p.id), ["b"]);
  const shown = new Set([...Object.values(CAT_GROUPS).flat(), "hotel"]);
  for (const p of PLACES) assert.ok(shown.has(p.cat), p.cat);
});
