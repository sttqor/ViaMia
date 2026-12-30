import assert from "node:assert/strict";
import test from "node:test";
import { CITIES, cityFromRow, cityName, currentCity, editRoute, inCity, nearestCity, openCities, pathMatters, pathText, regionsOf } from "./cities.js";
import { badPath, fromRow, togglePlace, toRow } from "./agency/tour-form.js";
import { frameFor, hopsBetween, regionAt } from "./city-travel.js";
import { project } from "./kyrgyz-map.js";
import { LANGUAGES } from "./i18n.js";

const both = CITIES.map((c) => ({ ...c, status: "open" }));

test("открыт один Ош: любой другой выбор ведёт в него", () => {
  assert.deepEqual(openCities(CITIES).map((c) => c.id), ["osh"]);
  for (const id of [null, undefined, "bishkek", "mars"]) assert.equal(currentCity(CITIES, id).id, "osh");
  assert.equal(currentCity(both, "bishkek").id, "bishkek");
  assert.equal(currentCity([], "osh").id, "osh"); // список пуст — запасной Ош
});

test("тур виден во всех городах пути, старый тур без пути — в Оше", () => {
  const long = { regions: ["osh", "alay", "bishkek"] };
  assert.ok(inCity(long, "osh") && inCity(long, "bishkek"));
  assert.ok(!inCity({ regions: ["osh"] }, "bishkek"));
  assert.deepEqual([regionsOf({}), regionsOf({ regions: [] }), regionsOf(undefined)], [["osh"], ["osh"], ["osh"]]);
});

test("правка маршрута не трогает точки другого города", () => {
  const ids = ["o1", "b1", "o2", "gone"];
  assert.deepEqual(editRoute(ids, ["o1", "o2"], ["o2", "o1"]), ["o2", "o1", "b1", "gone"]);
  assert.deepEqual(editRoute(ids, ["o1", "o2"], []), ["b1", "gone"]);
});

test("ближайший город и названия на всех языках", () => {
  assert.equal(nearestCity(both, [74.6, 42.8]).id, "bishkek");
  assert.equal(nearestCity(both, [72.8, 40.5]).id, "osh");
  for (const { code } of LANGUAGES) for (const id of ["osh", "bishkek", "issyk-kul", "naryn", "jalal-abad", "batken", "talas", "alay"]) assert.notEqual(cityName([], id, code), id, `${code}: ${id}`);
  const row = cityFromRow({ id: "tokmok", kind: "city", name: "Токмок", i18n: { en: { name: "Tokmok" } }, center_lat: 1, center_lng: 2, default_zoom: 13, bbox: null, status: "off", places_version: 0 });
  assert.deepEqual([cityName([row], "tokmok", "en"), cityName([row], "tokmok", "de")], ["Tokmok", "Токмок"]);
});

test("козёл: в Бишкек вверх и вправо, обратно вниз и влево, прыжки без разрывов", () => {
  const [osh, bishkek] = CITIES.map(project);
  assert.deepEqual([...new Set(hopsBetween(osh, bishkek).map((h) => h.dir))], ["up", "right"]);
  assert.deepEqual([...new Set(hopsBetween(bishkek, osh).map((h) => h.dir))], ["down", "left"]);
  const hops = hopsBetween(osh, bishkek);
  assert.deepEqual(hops[0].from, osh);
  assert.deepEqual(hops.at(-1).to, bishkek);
  for (let i = 1; i < hops.length; i++) assert.deepEqual(hops[i].from, hops[i - 1].to);
});

test("форма тура: путь по порядку нажатий, старт — только открытый агентствам город", () => {
  const cities = [...CITIES.map((c) => ({ ...c, status: c.id === "osh" ? "open" : "agency" })), { id: "alay", kind: "area", status: "off" }, { id: "naryn", kind: "city", status: "off" }];
  let f = fromRow(null, "osh");
  assert.deepEqual(f.regions, ["osh"]);
  f = togglePlace(togglePlace(f, "alay", cities), "bishkek", cities);
  assert.deepEqual(f.regions, ["osh", "alay", "bishkek"]);
  assert.equal(badPath(f, cities), false);
  assert.deepEqual(toRow(f, "draft").regions, f.regions);
  f = togglePlace(f, "osh", cities); // убрали старт — первым стал Алай
  assert.equal(badPath(f, cities), true);
  f = togglePlace(f, "alay", cities);
  assert.deepEqual([badPath(f, cities), f.lat], [false, 42.8765]); // точку ещё не ставили — карта в Бишкеке
  assert.equal(togglePlace({ ...f, pointSet: true, lat: 1 }, "osh", cities).lat, 1);
  assert.equal(badPath({ regions: [] }, cities), true);
  assert.equal(badPath({ regions: ["naryn"] }, cities), true);
  assert.deepEqual(fromRow({ title: "старый" }).regions, ["osh"]);
});

test("подпись пути", () => {
  const nameOf = (id) => cityName(CITIES, id, "ru");
  const t = (k, v) => `Старт: ${v.city}`;
  assert.equal(pathText({ regions: ["osh", "alay", "bishkek"] }, nameOf, t), "Ош → Алай → Бишкек · Старт: Ош");
  assert.equal(pathText({}, nameOf, t), "Ош");
  assert.deepEqual([pathMatters({}, "osh"), pathMatters({}, "bishkek"), pathMatters({ regions: ["osh", "alay"] }, "osh")], [false, true, true]);
});

test("козёл знает, в какой он области", () => {
  const at = (lat, lng) => regionAt(project({ lat, lng }));
  assert.equal(at(40.4, 73.4), "osh");
  assert.equal(at(41.4, 76), "naryn");
  assert.equal(at(42.49, 78.39), "issyk-kul");
  assert.equal(at(45, 60), undefined);
});

test("переход: весь путь и названия помещаются в кадр на любом экране", () => {
  const [osh, bishkek] = [{ lat: 40.5283, lng: 72.7985 }, { lat: 42.8765, lng: 74.6037 }];
  for (const [w, h] of [[360, 640], [390, 844], [1280, 720]]) {
    const { viewBox, name } = frameFor(osh, bishkek, w, h);
    const [x, y, vw, vh] = viewBox.split(" ").map(Number);
    assert.ok(Math.abs(vw / vh - w / h) < 0.01, "кадр заполняет экран без полей");
    assert.ok(name > 0);
    for (const p of [osh, bishkek].map(project)) {
      assert.ok(p[0] + 12 - x >= 39 && x + vw - p[0] - 12 >= 39, `${w}×${h}: сбоку`);
      assert.ok(p[1] + 48 - y >= 85 && y + vh - p[1] - 48 >= 39, `${w}×${h}: сверху и снизу`);
    }
  }
});
