import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { CITIES, cityFromRow, cityName, cityOfPoint, currentCity, defaultMode, editRoute, inCity, isInTown, isNearCity, openCities, pathMatters, pathText, peopleNear, regionsOf, soonCities } from "./cities.js";
import { nearestCity } from "./nearest-city.js";
import { fetchRoute } from "./routing.js";
import { OFFLINE_MIN_ZOOM, lat2y, lng2x, offlineMaxZoom } from "./tiles.js";
import { SELF_TOURS } from "./selfTours.js";
import { badPath, fromRow, togglePlace, toRow } from "./agency/tour-form.js";
import { frameFor, hopsBetween, regionAt } from "./city-travel.js";
import { project } from "./kyrgyz-map.js";
import { LANGUAGES } from "./i18n.js";

const both = CITIES.map((c) => ({ ...c, status: "open" }));

test("запасной список: открыты Ош и Бишкек, области — «Скоро»; закрытый выбор ведёт в Ош", () => {
  assert.deepEqual(openCities(CITIES).map((c) => c.id), ["osh", "bishkek"]);
  assert.deepEqual(soonCities([...CITIES, { id: "alay", kind: "area", status: "off" }]).map((c) => c.id), ["chuy", "issyk-kul", "naryn", "jalal-abad", "batken", "talas"]);
  for (const id of [null, undefined, "chuy", "mars"]) assert.equal(currentCity(CITIES, id).id, "osh");
  assert.equal(currentCity(both, "bishkek").id, "bishkek");
  assert.equal(currentCity([], "osh").id, "osh"); // список пуст — запасной Ош
});

test("запасной список — как в таблице: порядок, центр, масштаб, рамка", () => {
  const dir = new URL("../supabase/migrations/", import.meta.url);
  const rows = {};
  for (const f of readdirSync(dir).filter((x) => /_(cities|regions)\.sql$/.test(x)).sort())
    for (const m of readFileSync(new URL(f, dir), "utf8").matchAll(/\('([a-z-]+)',\s*'city',\s*'([^']+)',\s*([\d.]+),\s*([\d.]+),\s*(\d+),\s*(?:'\{([^}]+)\}'|null),\s*'\w+',\s*(\d+)\)/g))
      rows[m[1]] = { name: m[2], lat: +m[3], lng: +m[4], zoom: +m[5], bbox: m[6]?.split(",").map(Number), sort: rows[m[1]]?.sort ?? +m[7] };
  const table = Object.entries(rows).sort((a, b) => a[1].sort - b[1].sort).map(([id, { name, lat, lng, zoom, bbox }]) => ({ id, name, lat, lng, zoom, bbox }));
  assert.deepEqual(CITIES.map(({ id, name, lat, lng, zoom, bbox }) => ({ id, name, lat, lng, zoom, bbox })), table);
});

test("точка тура открывается в своём городе; «рядом» — только люди этого города", () => {
  const [osh, bishkek] = CITIES;
  const open = [osh, bishkek];
  const at = (city, regions, lat, lng) => cityOfPoint(open, city, { regions, lat, lng });
  assert.equal(at(bishkek, ["osh", "bishkek"], 40.53, 72.8), "osh"); // путь через оба, встреча в Оше
  assert.equal(at(osh, ["osh"], 42.87, 74.6), "bishkek"); // точка не в городе старта
  assert.equal(at(bishkek, ["osh"], 39.65, 72.9), "osh"); // далеко от всех — город пути
  assert.equal(at(osh, ["talas"], 42.52, 72.24), "osh"); // закрытый не открываем
  const people = [{ user_id: 1, lat: 40.53, lng: 72.8 }, { user_id: 2, lat: 42.87, lng: 74.6 }];
  assert.deepEqual([peopleNear(people, osh), peopleNear(people, bishkek)].map((l) => l.map((p) => p.user_id)), [[1], [2]]);
});

test("сервер маршрутов молчит 10 секунд — прямая линия; отмена остаётся отменой", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.mock.method(globalThis, "fetch", (_url, { signal }) => new Promise((_, no) => {
    const stop = () => no(new DOMException("aborted", "AbortError"));
    if (signal.aborted) stop();
    signal.addEventListener("abort", stop);
  }));
  const pts = [[72.8, 40.5], [72.81, 40.51]];
  const slow = fetchRoute(pts);
  t.mock.timers.tick(10000);
  assert.equal((await slow).approx, true);
  const ctrl = new AbortController();
  const dropped = fetchRoute(pts, "foot", ctrl.signal);
  ctrl.abort();
  await assert.rejects(dropped);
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
  for (const { code } of LANGUAGES) for (const id of [...CITIES.map((c) => c.id), "alay"]) assert.notEqual(cityName([], id, code), id, `${code}: ${id}`);
  const row = cityFromRow({ id: "tokmok", kind: "city", name: "Токмок", i18n: { en: { name: "Tokmok" } }, center_lat: 1, center_lng: 2, default_zoom: 13, bbox: null, status: "off", places_version: 0 });
  assert.deepEqual([cityName([row], "tokmok", "en"), cityName([row], "tokmok", "de")], ["Tokmok", "Токмок"]);
});

test("область узнаём по границе, а город внутри неё — точнее", () => {
  const at = (lat, lng, list = both) => nearestCity(list, [lng, lat]).id;
  assert.deepEqual([at(42.87, 74.6), at(42.84, 75.3), at(42.65, 77.08), at(40.82, 75.29), at(41.34, 72.93), at(40.01, 70.35), at(42.52, 72.38)], ["bishkek", "chuy", "issyk-kul", "naryn", "jalal-abad", "batken", "talas"]);
  assert.equal(at(42.84, 75.3, both.slice(0, 2)), "bishkek"); // Чуй закрыт — ближайший открытый
  assert.equal(at(43.24, 76.9), "chuy"); // Алматы: вне страны — ближайший центр
});

// Саймалуу-Таш и Боомское ущелье стоят на самой границе областей, а наша граница упрощена
test("каждая прогулка лежит в своём городе или области", () => {
  for (const x of SELF_TOURS) for (const id of regionsOf(x)) {
    const c = CITIES.find((y) => y.id === id);
    assert.ok(c, `${x.id}: нет города ${id}`);
    if (id !== "osh" && id !== "bishkek" && !["self-saimaluu-tash", "self-boom"].includes(x.id)) assert.equal(nearestCity(both, [x.lng, x.lat]).id, id, x.id);
    if (defaultMode(c) === "car") assert.ok(isInTown(c, [x.lng, x.lat]), `${x.id}: вне рамки ${id}`);
  }
});

// Ниже планки город выглядит пустым рядом с Ошем — новый не открывать, пока не набрал
test("в каждом городе есть чем занять день: прогулки и еда", () => {
  for (const c of CITIES) {
    const own = SELF_TOURS.filter((x) => regionsOf(x).includes(c.id));
    const food = own.filter((x) => x.category === "food").length;
    assert.ok(own.length - food >= 4 && food >= 1, `${c.id}: прогулок ${own.length - food}, еды ${food}`);
  }
});

test("рамки: вся область — «здесь», из соседнего города — нет; офлайн-карта не раздувается", () => {
  const by = Object.fromEntries(CITIES.map((c) => [c.id, c]));
  assert.ok(isNearCity(by["issyk-kul"], [77.08, 42.65])); // Чолпон-Ата, 110 км от Каракола
  assert.ok(!isNearCity(by.talas, [74.6, 42.87]) && !isNearCity(by.osh, [74.6, 42.87]));
  assert.deepEqual(["osh", "bishkek", "issyk-kul"].map((id) => defaultMode(by[id])), ["foot", "foot", "car"]);
  assert.deepEqual([offlineMaxZoom(by.osh.bbox), offlineMaxZoom(by.bishkek.bbox)], [14, 14]);
  for (const id of ["chuy", "issyk-kul", "naryn", "jalal-abad", "batken", "talas"]) assert.ok(offlineMaxZoom(by[id].bbox) >= 11 && offlineMaxZoom(by[id].bbox) < 14, id);
  for (const { id, zoom, bbox: [w, s, e, n] } of CITIES) {
    assert.ok(OFFLINE_MIN_ZOOM <= zoom, id); // область открывается на 7 — без сети не пустая
    let tiles = 0;
    for (let z = OFFLINE_MIN_ZOOM; z <= offlineMaxZoom([w, s, e, n]); z++) tiles += (lng2x(e, z) - lng2x(w, z) + 1) * (lat2y(s, z) - lat2y(n, z) + 1);
    assert.ok(tiles <= 2000, `${id}: ${tiles}`);
  }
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
  const cities = [...CITIES.map((c) => ({ ...c, status: c.id === "osh" ? "open" : "agency" })), { id: "alay", kind: "area", status: "off" }].map((c) => (c.id === "naryn" ? { ...c, status: "off" } : c));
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

test("переход: весь путь помещается в кадр между любыми городами на любом экране", () => {
  for (const [w, h] of [[320, 568], [360, 640], [390, 844], [1280, 720]])
    for (const from of CITIES) for (const to of CITIES) {
      if (from === to) continue;
      const at = `${from.id} → ${to.id}, ${w}×${h}`;
      const { viewBox, name } = frameFor(from, to, w, h);
      const [x, y, vw, vh] = viewBox.split(" ").map(Number);
      const k = w / vw;
      assert.ok(Math.abs(vw / vh - w / h) < 0.01, `${at}: кадр заполняет экран без полей`);
      assert.ok(Math.abs(name * k - 18) < 0.2 && k <= 3.21 && k > 0.7, `${at}: масштаб ${k}`);
      for (const p of [from, to].map(project)) {
        assert.ok(p[0] + 12 - x >= 22 && x + vw - p[0] - 12 >= 22, `${at}: сбоку`);
        assert.ok(p[1] + 48 - y >= 85 && y + vh - p[1] - 48 >= 39, `${at}: сверху и снизу`);
      }
      assert.ok(hopsBetween(project(from), project(to)).length > 0, `${at}: козлу некуда прыгать`);
    }
});
