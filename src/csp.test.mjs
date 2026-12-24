// Скрипт темы в index.html разрешён политикой (vercel.json) по хэшу: поправили скрипт — поправить и хэш, иначе браузер его не выполнит
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";

test("хэш встроенного скрипта совпадает с Content-Security-Policy", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8").replace(/\r\n/g, "\n"); // в windows git меняет переводы строк
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const config = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const csp = config.headers[0].headers.find((h) => h.key === "Content-Security-Policy").value;
  assert.ok(scripts.length > 0);
  for (const code of scripts) assert.ok(csp.includes(`'sha256-${createHash("sha256").update(code).digest("base64")}'`));
});
