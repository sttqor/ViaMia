import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { PHRASES, phraseAudio } from "./home-data.js";

test("у каждой фразы своё имя записи, у другого текста записи нет", () => {
  assert.equal(new Set(PHRASES.map((p) => p.audio).filter(Boolean)).size, PHRASES.length);
  assert.equal(phraseAudio("Рахмат"), "rakhmat");
  assert.equal(phraseAudio("Башка сөз"), undefined);
});

test("каждый mp3 в phrase-audio относится к фразе", () => {
  const names = PHRASES.map((p) => `${p.audio}.mp3`);
  const files = readdirSync(new URL("./phrase-audio/", import.meta.url)).filter((f) => f.endsWith(".mp3"));
  assert.deepEqual(files.filter((f) => !names.includes(f)), []);
});
