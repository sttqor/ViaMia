import test from "node:test";
import assert from "node:assert/strict";
import { rateAt, yurtLift } from "./rating.js";

test("палец на ползунке попадает в свою юрту, за краем — в крайнюю", () => {
  assert.deepEqual([-20, 0, 1, 50, 51, 249, 400].map((x) => rateAt(x, 250)), [1, 1, 1, 1, 2, 5, 5]);
  assert.equal(rateAt(0, 0), 1);
});

test("поднимается юрта под пальцем, после отпускания все на месте", () => {
  assert.ok(yurtLift(3, 3, true).scale > yurtLift(2, 3, true).scale);
  assert.deepEqual(yurtLift(3, 3, false), { scale: 1, y: 0 });
});
