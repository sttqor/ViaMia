// Всё переведено на все языки: строки интерфейса, туры, категории, советы, предметы, фразы.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { CATEGORIES, EXPERIENCES } from "./data.js";
import { PHRASES } from "./home-data.js";
import { TRAVEL_PHRASES, phraseTarget } from "./travel-phrases.js";
import { DICT, LANGUAGES, formatWhen, loadLang, localize } from "./i18n.js";
import { SELF_TOURS } from "./selfTours.js";
import { TIP_PLACES, TIPS } from "./tips-data.js";

const CODES = LANGUAGES.map((l) => l.code);
const OTHER = CODES.filter((c) => c !== "ru" && c !== "en");
await Promise.all(CODES.map(loadLang));

const vars = (s) => [...JSON.stringify(s).matchAll(/\{\w+\}/g)].map((m) => m[0]);
const items = TIP_PLACES.flatMap((p) => p.items);
const tips = items.map((it) => TIPS.find((x) => x.id === it.tip));
const cards = [...EXPERIENCES, ...SELF_TOURS, ...CATEGORIES, ...tips, ...TIP_PLACES.map((p) => p.about)];

test("у каждого языка есть все строки, подстановки те же", () => {
  for (const lang of CODES) {
    for (const [key, ru] of Object.entries(DICT.ru)) {
      const text = DICT[lang][key];
      assert.ok(text, `${lang}: нет ${key}`);
      if (typeof ru === "string") assert.deepEqual(vars(text).sort(), vars(ru).sort(), `${lang}: ${key}`);
    }
  }
});

test("карточки и советы переведены: те же поля, что у en, те же длины списков", () => {
  for (const lang of OTHER) {
    for (const card of cards) {
      const own = DICT[lang].content[card.id];
      for (const [field, en] of Object.entries(card.en)) {
        if (en.length) assert.ok(own?.[field], `${lang}: ${card.id}.${field}`);
        if (en.length && Array.isArray(en)) assert.equal(own[field].length, en.length, `${lang}: ${card.id}.${field}`);
      }
    }
  }
  assert.equal(localize(EXPERIENCES[0], "de").title, DICT.de.content[EXPERIENCES[0].id].title);
});

test("у предметов есть перевод названия, у фраз — перевод и чтение", () => {
  for (const { id } of items) assert.ok(DICT.ru[`tips.item.${id}`], id);
  for (const phrase of TRAVEL_PHRASES) for (const lang of CODES) assert.ok(phrase[lang], `${phrase.ky}: ${lang}`);
  assert.deepEqual([phraseTarget("ky", ["ky", "ru"]), phraseTarget("ru", ["ru", "ky"]), phraseTarget("de", ["de", "ru"]), phraseTarget("de", ["de", "ky"])], ["ru", "ky", "ru", "ky"]);
  for (const phrase of PHRASES) {
    for (const lang of CODES) assert.ok(phrase[lang], `${phrase.ky}: ${lang}`);
    for (const lang of CODES.filter((c) => c !== "ky" && c !== "kk")) assert.ok(phrase.say[lang], `${phrase.ky}: ${lang}`); // ky и kk читают по-русски
  }
});

test("нет языка в браузере — месяц и день недели всё равно свои", () => {
  const day = new Date("2026-12-25T06:00:00Z");
  const opts = { timeZone: "Asia/Bishkek", weekday: "long", day: "numeric", month: "long" };
  for (const [lang, month, weekday] of [["ky", "декабрь", "жума"], ["kk", "желтоқсан", "жұма"], ["uz", "dekabr", "juma"]]) {
    assert.match(formatWhen(day, lang, opts), new RegExp(month));
    assert.match(formatWhen(day, lang, opts), new RegExp(weekday));
  }
});

test("каждый ключ из кода сайта и телефона есть в словаре", () => {
  const root = new URL("../", import.meta.url);
  const files = ["src/", "mobile/src/", "mobile/lib/"].flatMap((d) =>
    readdirSync(new URL(d, root), { recursive: true }).filter((f) => /\.jsx?$/.test(f)).map((f) => new URL(d + f.replaceAll("\\", "/"), root)));
  assert.ok(files.length > 200);
  for (const f of files) {
    for (const [, key] of readFileSync(f, "utf8").matchAll(/\b(?:t|plural)\(\s*"([\w-]+(?:\.[\w-]+)+)"/g)) assert.ok(DICT.ru[key], `${f.pathname}: ${key}`);
  }
});
