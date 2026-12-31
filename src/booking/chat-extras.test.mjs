import { test } from "node:test";
import assert from "node:assert/strict";
import { foreignScript, maskContacts, pointOf, pointText } from "./chat-extras.js";

test("«Перевести» сразу под сообщением — только у чужого письма", () => {
  assert.equal(foreignScript("Where do we meet?", "ru"), true);
  assert.equal(foreignScript("Где встречаемся?", "en"), true);
  assert.equal(foreignScript("Где встречаемся?", "ru"), false);
  assert.equal(foreignScript("Hello", "ja"), true);
  assert.equal(foreignScript("どこで会いますか", "ja"), false);
  assert.equal(foreignScript("👍 09:00", "en"), false);
});

test("контакты не уходят переводчику и возвращаются на место", () => {
  const { masked, restore } = maskContacts("Звоните +996 555 12 34 56 или a.b@mail.kg, @guide_osh, https://x.kg/a в 09:00");
  assert.equal(masked, "Звоните [1] или [2] [3], [4] в 09:00");
  assert.equal(restore("Call [1] or [2] [ 3 ] [4]"), "Call +996 555 12 34 56 or a.b@mail.kg, @guide_osh https://x.kg/a");
});

test("точка: туда и обратно, чужой текст точкой не становится", () => {
  assert.deepEqual(pointOf(pointText([72.7986123, 40.5296412])), { lat: 40.52964, lng: 72.79861 });
  assert.equal(pointOf("📍 у рынка"), null);
  assert.equal(pointOf("40.5, 72.8"), null);
});
