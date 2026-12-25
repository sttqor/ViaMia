import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CURRENCIES, LANGUAGES } from "./i18n.js";
import { LANGS } from "./translate.js";

const names = JSON.parse(readFileSync(new URL("../mobile/lib/display-names.json", import.meta.url), "utf8"));

test("для телефона есть названия всех языков и валют", () => {
  for (const { code: ui } of LANGUAGES) {
    for (const code of [...LANGS, ...LANGUAGES.map((l) => l.code)]) assert.ok(names.language[ui][code], `${ui}: ${code} — node scripts/make-display-names.mjs`);
    for (const { code } of CURRENCIES) assert.ok(names.currency[ui][code], `${ui}: ${code}`);
  }
  assert.equal(names.language.ru.en, "английский");
});
