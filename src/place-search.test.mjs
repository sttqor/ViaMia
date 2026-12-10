import { test } from "node:test";
import assert from "node:assert/strict";
import { placeMatches } from "./place-search.js";

test("«кафе» и «кафешки» находят всю категорию, чужие — нет", () => {
  const cafe = { name: "Navat", cat: "food" };
  const atm = { name: "", cat: "atm" };
  assert.ok(placeMatches(cafe, "кафе", "Еда"));
  assert.ok(placeMatches(cafe, "кафешки", "Еда"));
  assert.ok(!placeMatches(atm, "кафе", "Деньги"));
  assert.ok(placeMatches(atm, "банкомат", "Деньги"));
  assert.ok(placeMatches({ name: "Ак-Буура", cat: "park" }, "ак-бу", "Парки"));
});
