import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_END_MS, NO_SPEECH_MS, NO_START_MS, SILENCE_MS, createSession } from "./dictation-session.js";
import { fixTerms } from "./speech-terms.js";

function make(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const log = [];
  const put = (name) => (value) => log.push(value === undefined ? name : `${name}:${value}`);
  const session = createSession({ stop: put("stop"), abort: put("abort") }, { onText: put("text"), onDone: put("done"), onError: put("error"), onClose: put("close") });
  return { log, session, tick: (ms) => t.mock.timers.tick(ms) };
}

test("система не ответила на запуск — ошибка, а не вечное «слушаю»", (t) => {
  const { log, tick } = make(t);
  tick(NO_START_MS);
  assert.deepEqual(log, ["close", "error:start", "abort"]);
});

test("«стоп» срабатывает, даже если система молчит, и опоздавшие события ничего не меняют", (t) => {
  const { log, session, tick } = make(t);
  session.started();
  session.text("привет");
  session.stop();
  tick(NO_END_MS);
  session.ended();
  session.text("ещё");
  session.fail("net");
  assert.deepEqual(log, ["text:привет", "stop", "close", "done:привет", "abort"]);
});

test("после «стоп» поздний текст и поздний старт запись не продлевают", (t) => {
  const { log, session, tick } = make(t);
  session.stop();
  session.started();
  session.text("привет");
  session.stop();
  tick(NO_END_MS);
  assert.deepEqual(log, ["stop", "text:привет", "close", "done:привет", "abort"]);
});

test("договорил — запись заканчивается сама; ничего не сказал — «не услышал»", (t) => {
  const a = make(t);
  a.session.started();
  a.session.text("где базар");
  a.tick(SILENCE_MS);
  a.session.ended();
  assert.deepEqual(a.log, ["text:где базар", "stop", "close", "done:где базар"]);
  t.mock.timers.reset();
  const b = make(t);
  b.session.started();
  b.tick(NO_SPEECH_MS);
  b.session.ended();
  assert.deepEqual(b.log, ["stop", "close", "error:quiet"]);
});

test("хвост прошлой записи не обрывает новую; уход с экрана молчит", (t) => {
  const { log, session, tick } = make(t);
  session.ended();
  session.cancel();
  tick(NO_START_MS);
  assert.deepEqual(log, ["close", "abort"]);
});

test("местные названия правятся только целым словом", () => {
  assert.equal(fixTerms("как пройти на Сулейман Тоо?"), "как пройти на Сулайман-Тоо?");
  assert.equal(fixTerms("where is suleiman too"), "where is Sulaiman-Too");
  assert.equal(fixTerms("I like Solomon too"), "I like Solomon too");
  assert.equal(fixTerms("рак бурая, ак бурасы"), "рак бурая, ак бурасы");
});
