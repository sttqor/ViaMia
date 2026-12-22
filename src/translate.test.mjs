import { test } from "node:test";
import assert from "node:assert/strict";
import { chunks, readAnswer, speechLang, toLatin, translate } from "./translate.js";

test("длинный текст делится на куски до предела и ничего не теряет", () => {
  const bytes = (s) => new TextEncoder().encode(s).length;
  for (const text of ["Где базар? Сколько стоит? ".repeat(20), "слово ".repeat(80), "请带我去机场".repeat(60)]) {
    const parts = chunks(text, 100);
    assert.ok(parts.length > 1);
    assert.ok(parts.every((p) => bytes(p) <= 100));
    assert.equal(parts.join("").replace(/\s/g, ""), text.replace(/\s/g, ""));
  }
  assert.deepEqual(chunks("Hello!"), ["Hello!"]);
  assert.deepEqual(chunks("?!"), ["?!"]);
});

test("ответ сервиса: машинный перевод важнее людского, лимит и тот же язык", () => {
  const ok = { responseStatus: 200, responseData: { translatedText: "а почём щас бакс?" }, matches: [{ "created-by": "MateCat", translation: "а почём щас бакс?" }, { "created-by": "MT!", translation: "Сколько это &quot;стоит&quot;?" }] };
  assert.equal(readAnswer(ok, "Канча турат?"), 'Сколько это "стоит"?');
  assert.equal(readAnswer({ responseStatus: "403", responseData: { translatedText: "PLEASE SELECT TWO DISTINCT LANGUAGES" }, matches: "" }, "Вода"), "Вода");
  assert.throws(() => readAnswer({ responseStatus: 429, responseData: { translatedText: "MYMEMORY WARNING" } }, "x"), { code: "limit" });
  assert.throws(() => readAnswer({ responseStatus: 500 }, "x"), { code: "net" });
});

test("произношение латиницей и язык для микрофона", () => {
  assert.equal(toLatin("Жакшы калыңыз", "ky"), "Jakshy kalyngyz");
  assert.equal(toLatin("Щука, 5 сом", "ru"), "Shchuka, 5 som");
  assert.equal(speechLang("zh"), "zh-CN");
  assert.equal(speechLang("xx"), "en-US");
});

test("перевод в обе стороны: пара языков уходит как выбрана, китайский — zh-CN", async (t) => {
  const pairs = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    pairs.push(new URL(url).searchParams.get("langpair"));
    return { ok: true, status: 200, json: async () => ({ responseStatus: 200, responseData: { translatedText: "ok" } }) };
  });
  await translate("Салам", "ky", "zh");
  await translate("你好", "zh", "ky");
  assert.deepEqual(pairs, ["ky|zh-CN", "zh-CN|ky"]);
  assert.equal(await translate("Салам", "ky", "ky"), "Салам");
});
