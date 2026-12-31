import { test } from "node:test";
import assert from "node:assert/strict";
import { maskBad } from "./clean-text.js";

test("мат закрыт точками", () => {
  for (const bad of ["хуйня", "нахуй", "пиздец", "заебал", "Блядь", "бля", "сука", "Fucking", "motherfucker", "bitch", "siktir", "котогу"]) assert.equal(maskBad(`${bad}!`), `${bad[0]}•••!`, bad);
});

test("обычные слова не трогаем", () => {
  const ok = "Хуже не будет. Небо, себе, тебе, хлеба, учебник, ребята, погреба, требует, употреблять, оскорблять, бляха, застрахуй, худой, суккулент, рассуки, котлета, которуу, которого, дебют, Scunthorpe, computa, assistant, мандарин, подстрахуй, лебедь, судака, eb, fuchsia";
  assert.equal(maskBad(ok), ok);
  assert.equal(maskBad(null), "");
});
