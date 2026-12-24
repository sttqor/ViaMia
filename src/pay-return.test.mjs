import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePayReturn } from "./pay-return.js";

test("возврат после оплаты: код, исход и откуда платили", () => {
  assert.deepEqual(parsePayReturn("?paid=OSH-AAAA-BBBB"), { code: "OSH-AAAA-BBBB", ok: true, app: false });
  assert.deepEqual(parsePayReturn("?payfail=OSH-1&app=1"), { code: "OSH-1", ok: false, app: true });
  assert.equal(parsePayReturn("?paid=OSH-1?pg_order_id=5").code, "OSH-1"); // платёжка дописала своё
  assert.equal(parsePayReturn("?ticket=OSH-1"), null);
  assert.equal(parsePayReturn("?paid="), null);
});
