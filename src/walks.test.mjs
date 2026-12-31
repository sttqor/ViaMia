import assert from "node:assert/strict";
import test from "node:test";
import { SELF_TOURS } from "./selfTours.js";
import { mergeWalks } from "./walks.js";
import { fromWalk, toWalk, walkId, walkReady } from "./agency/walk-form.js";
import { loadLang, localize } from "./i18n.js";

const [first] = SELF_TOURS;
const osh = { id: "osh", lat: 40.5, lng: 72.8 };

test("без строк из базы прогулки прежние; новая добавляется, скрытая пропадает", () => {
  assert.deepEqual(mergeWalks(SELF_TOURS, null), SELF_TOURS);
  const added = mergeWalks(SELF_TOURS, [{ id: "self-new-1", hidden: false, data: { ...first, title: "Новая" } }]);
  assert.equal(added.length, SELF_TOURS.length + 1);
  assert.deepEqual([added.at(-1).id, added.at(-1).selfGuided, added.at(-1).price], ["self-new-1", true, 0]);
  assert.equal(mergeWalks(SELF_TOURS, [{ id: first.id, hidden: true, data: first }]).some((w) => w.id === first.id), false);
});

test("правка текста: перевод этого поля больше не показывается, остальные — да", async () => {
  await Promise.all(["de", "ky"].map(loadLang));
  const [w] = mergeWalks(SELF_TOURS, [{ id: first.id, hidden: false, data: { ...first, title: "Гора", en: { ...first.en, title: "The hill" } } }]);
  assert.equal(localize(w, "ru").title, "Гора");
  assert.equal(localize(w, "de").title, "The hill"); // немецкий про старое название — берём английское
  assert.equal(localize(w, "ky").title, "Гора");
  assert.equal(localize(w, "de").description, localize(first, "de").description);
});

test("форма: каждая вшитая прогулка открывается и сохраняется без потерь", () => {
  for (const w of SELF_TOURS) {
    const f = fromWalk(w, osh);
    assert.ok(walkReady(f), w.id);
    assert.deepEqual(toWalk(f, w), { ...w, regions: w.regions || ["osh"] }, w.id);
  }
  assert.equal(walkReady(fromWalk(null, osh)), false);
  assert.equal(walkId("Osh by night!", "k3f1"), "self-osh-by-night-k3f1");
  assert.equal(walkId("Ночь", "k3f1"), "self-walk-k3f1");
});
