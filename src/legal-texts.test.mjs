import test from "node:test";
import assert from "node:assert/strict";
import { PRIVACY } from "./privacy-text.js";
import { TERMS } from "./terms-text.js";
import { PAYMENT } from "./payment-text.js";
import { AGENCY_TERMS } from "./agency-terms-text.js";

// ru и en должны совпадать по разделам и пунктам: правку в одном языке легко забыть в другом
for (const [name, doc] of Object.entries({ PRIVACY, TERMS, PAYMENT, AGENCY_TERMS })) {
  test(`${name}: ru и en одной структуры, без черновых пометок`, () => {
    const shape = (d) => d.sections.map((s) => s.p.length);
    assert.deepEqual(shape(doc.ru), shape(doc.en));
    assert.doesNotMatch(JSON.stringify(doc), /ТРЕБУЕТ ПРОВЕРКИ|PENDING LEGAL|TODO|undefined/);
    // ключи React — заголовок и текст пункта, повторов быть не должно
    for (const d of [doc.ru, doc.en]) {
      assert.equal(new Set(d.sections.map((s) => s.h)).size, d.sections.length);
    }
  });
}
