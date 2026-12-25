// node supabase/functions/push-text.test.mjs
import assert from "node:assert/strict";
import { WORDS } from "./_shared/push-words.js";
import { pushLang, pushText, pushUrl } from "./_shared/push-text.js";

assert.equal(pushLang("ky"), "ky");
assert.equal(pushLang("xx"), "en");
assert.equal(pushText("reminder", { tour: "X", date: "2026-12-20", left: 6 }, "de").body.includes("6"), true);
for (const [lang, words] of Object.entries(WORDS)) assert.deepEqual(Object.keys(words), Object.keys(WORDS.ru), lang);
assert.deepEqual(pushText("confirmed", { tour: "Сулайман-Тоо", date: "2026-12-20" }, "ru"), {
  title: "Бронь подтверждена",
  body: "Сулайман-Тоо · 2026-12-20. Детали — в билете",
});
assert.equal(pushText("message", { name: "Айбек", text: "привет" }, "en").body, "Айбек: привет");
assert.equal(pushText("cancelled", { tour: "X" }, "ru").body, "X"); // без даты — без хвоста « · »
assert.deepEqual(pushText("paid", { tour: "X", date: "2026-12-20" }, "ru"), { title: "Бронь оплачена", body: "X · 2026-12-20" });
assert.equal(pushText("paid", { tour: "X" }, "en").title, "Booking fee paid");
assert.equal(pushText("reminder", { tour: "X", date: "2026-12-20", left: 6 }, "ru").body, "Заявка сгорит через 6 ч. X · 2026-12-20");
assert.equal(pushText("new", { tour: "X", date: "2026-12-20", time: "09:00", guests: 2 }, "en").body, "X · 2026-12-20, 09:00 · guests: 2");
assert.equal(pushUrl({ kind: "stale", to_user: "u" }, "AB"), "/");
assert.equal(pushText("unknown", {}, "ru"), null);
assert.equal(pushText("message", { text: "a".repeat(500) }, "ru").body.length, 180);
assert.equal(pushUrl({ to_user: "u" }, "AB 12"), "/?ticket=AB%2012");
assert.equal(pushUrl({ to_agency: "a" }, "AB12"), "/");
console.log("push-text: ok");

// гиду: назначили на тур и сообщение туриста — кабинет, а не билет
{
  const { pushText: pt, pushUrl: pu } = await import("./_shared/push-text.js");
  const a = pt("assigned", { tour: "Пешая", date: "2026-12-10", time: "10:00", guests: 2 }, "ru");
  if (a.title !== "Вы гид на туре" || a.body !== "Пешая · 2026-12-10, 10:00 · гостей: 2") throw new Error("assigned text: " + JSON.stringify(a));
  if (pt("guide_message", { name: "Айгерим", text: "где встреча?" }, "en").body !== "Айгерим: где встреча?") throw new Error("guide_message");
  if (pu({ kind: "assigned", to_user: "x" }, "ABC") !== "/" || pu({ kind: "guide_message", to_user: "x" }, "ABC") !== "/") throw new Error("guide url");
  if (pu({ kind: "message", to_user: "x" }, "ABC") !== "/?ticket=ABC") throw new Error("tourist url changed");
  console.log("guide push ok");
}
