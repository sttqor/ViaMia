// node --test: слияние избранного, маршрута и броней при входе и с двух устройств
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyDelta, cancelLocal, dropRemoved, mergeBookings, mergeOnStart, mergeRoute } from "./account-merge.js";

test("отмена: бронь из базы остаётся со статусом «отменена», локальная убирается", () => {
  const list = [{ code: "A", status: "pending", synced: true }, { code: "B", synced: false }];
  assert.equal(cancelLocal(list, list[0]).find((b) => b.code === "A").status, "cancelled");
  assert.deepEqual(cancelLocal(list, list[1]).map((b) => b.code), ["A"]);
});

test("добавил здесь, удалил на другом устройстве — оба изменения сохраняются", () => {
  const base = { saved: ["a", "b"], route: [] };
  const local = { saved: ["a", "b", "c"], route: [] }; // здесь добавили c
  const profile = { saved: ["a"], route: [] }; // там удалили b
  assert.deepEqual(applyDelta(base, local, profile).saved, ["a", "c"]);
});

test("удалил здесь — не возвращается из аккаунта; чужое добавление дописывается в конец", () => {
  const base = { saved: [], route: ["x", "y"] };
  const local = { saved: [], route: ["y"] };
  const profile = { saved: [], route: ["x", "y", "z"] };
  assert.deepEqual(applyDelta(base, local, profile).route, ["y", "z"]);
});

test("профиля ещё нет — пишем своё как есть", () => {
  const local = { saved: ["a"], route: ["r"] };
  assert.deepEqual(applyDelta({ saved: [], route: [] }, local, null), local);
});

test("гость не трогал маршрут по умолчанию — берётся маршрут аккаунта", () => {
  assert.deepEqual(mergeRoute(["s1"], ["d1", "d2"], ["d1", "d2"]), ["s1"]);
});

test("гость собрал свой маршрут — свой + недостающее из аккаунта", () => {
  assert.deepEqual(mergeRoute(["s1", "g1"], ["g1", "g2"], ["d1"]), ["g1", "g2", "s1"]);
  assert.deepEqual(mergeRoute([], ["g1"], ["d1"]), ["g1"]);
});

test("брони: статус с сервера главнее, копия тура с устройства остаётся", () => {
  const local = [{ code: "A", status: "pending", exp: { id: 1 }, createdAt: "2026-12-01" }];
  const remote = [{ code: "A", status: "confirmed", exp: null, createdAt: "2026-12-01" }];
  const [b] = mergeBookings(local, remote);
  assert.equal(b.status, "confirmed");
  assert.deepEqual(b.exp, { id: 1 });
});

test("брони: новая с сервера добавляется, новые сверху", () => {
  const local = [{ code: "A", exp: { id: 1 }, createdAt: "2026-12-01" }];
  const remote = [{ code: "B", exp: { id: 2 }, createdAt: "2026-12-03" }];
  assert.deepEqual(mergeBookings(local, remote).map((b) => b.code), ["B", "A"]);
});

test("запуск: удалённое на другом устройстве не возвращается, первый вход — складывает", () => {
  const local = { saved: ["a", "b"], route: ["r"] };
  const profile = { saved: ["a"], route: ["r"] }; // b удалили на другом устройстве
  assert.deepEqual(mergeOnStart({ saved: ["a", "b"], route: ["r"] }, local, profile, []).saved, ["a"]);
  assert.deepEqual(mergeOnStart(null, local, profile, []).saved, ["a", "b"]);
});

test("запись не прошла, база прежняя — добавленное не теряется", () => {
  const base = { saved: ["a"], route: [] }; // «b» добавили, но записать не вышло
  assert.deepEqual(applyDelta(base, { saved: ["a", "b", "c"], route: [] }, { saved: ["a"], route: [] }).saved, ["a", "b", "c"]);
});

test("список меняли, пока шла запись — правки остаются, чужое добавление приходит", () => {
  const sent = { saved: ["a", "b"], route: [] };
  const now = { saved: ["a", "c"], route: [] }; // b убрали, c добавили
  const written = { saved: ["a", "b", "x"], route: [] }; // x пришёл с другого устройства
  assert.deepEqual(applyDelta(sent, now, written).saved, ["a", "c", "x"]);
});

test("убранная прогулка уходит из сохранённого, старый стартовый маршрут не считается своим", () => {
  const start = ["self-sulaiman", "self-center"];
  assert.deepEqual(mergeRoute(["s1"], dropRemoved([...start, "self-jayma"]), start), ["s1"]);
  assert.deepEqual(dropRemoved(undefined), []);
});
