// Названия языков переводчика и валют на языках интерфейса — для телефона: в Hermes нет Intl.DisplayNames.
// Запуск: node scripts/make-display-names.mjs → mobile/lib/display-names.json (новый язык или валюта — запустить снова).
import { writeFileSync } from "node:fs";
import { CURRENCIES, LANGUAGES } from "../src/i18n.js";
import { LANGS } from "../src/translate.js";

const ui = LANGUAGES.map((l) => l.code);
const table = (type, codes) =>
  Object.fromEntries(ui.map((lang) => {
    const names = new Intl.DisplayNames([lang], { type });
    return [lang, Object.fromEntries(codes.map((code) => [code, names.of(code)]))];
  }));

writeFileSync(
  new URL("../mobile/lib/display-names.json", import.meta.url),
  JSON.stringify({ language: table("language", [...new Set([...LANGS, ...ui])]), currency: table("currency", CURRENCIES.map((c) => c.code)) }) + "\n",
);
