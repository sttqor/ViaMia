import assert from "node:assert/strict";
import test from "node:test";
import { isOlder } from "./version.js";

test("версии сравниваются числами; неизвестная — не старая", () => {
  assert.equal(isOlder("1.0.9", "1.0.10"), true);
  assert.equal(isOlder("1.0.10", "1.0.9"), false);
  assert.equal(isOlder("1.0.6", "1.0.6"), false);
  assert.equal(isOlder("1.9.9", "2.0.0"), true);
  assert.equal(isOlder(undefined, "2.0.0"), false);
  assert.equal(isOlder("1.0.6", null), false);
});
