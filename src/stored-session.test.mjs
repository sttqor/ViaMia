import { test } from "node:test";
import assert from "node:assert/strict";
import { storedUser } from "./stored-session.js";

const auth = { storageKey: "sb-x-auth-token" };
const box = (v) => ({ getItem: (k) => (k === auth.storageKey ? v : null) });

test("без сети человек берётся из сохранённого входа", () => {
  assert.equal(storedUser(auth, box(JSON.stringify({ access_token: "t", expires_at: 1, user: { id: "u1" } }))).id, "u1");
});

test("вышел, запись испорчена или хранилище недоступно — никого", () => {
  assert.equal(storedUser(auth, box(null)), null);
  assert.equal(storedUser(auth, box("{")), null);
  assert.equal(storedUser(auth, box("{}")), null);
  assert.equal(storedUser(auth, undefined), null);
});
