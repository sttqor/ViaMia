import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

// Metro помнит, куда ведёт "react-native", на всю папку сразу (mobile/metro.config.js): сосед в этой папке —
// и OshText подключает сам себя, приложение падает при запуске, причём не в каждой сборке
test("в папке OshText.js нет других файлов", () => {
  assert.deepEqual(readdirSync(new URL("../mobile/lib/osh-text/", import.meta.url)), ["OshText.js"]);
  assert.match(readFileSync(new URL("../mobile/metro.config.js", import.meta.url), "utf8"), /"lib", "osh-text", "OshText\.js"/);
});
