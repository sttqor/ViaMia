// Ссылка на тур: адрес понимает приложение, а у страницы свой текст и фото для мессенджера и поиска
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openTours, tourPage } from "../scripts/tour-pages.mjs";
import { tourFromPath, tourUrl } from "./place-card.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("адрес тура туда и обратно", () => {
  for (const lang of ["ru", "en", "ky"]) assert.equal(tourFromPath(new URL(tourUrl("self-ala-too", lang)).pathname), "self-ala-too");
  assert.equal(new URL(tourUrl("self-ala-too", "ru")).pathname, "/t/self-ala-too");
  for (const path of ["/", "/terms", "/t/", "/en", "/t/a/b", "/privacy"]) assert.equal(tourFromPath(path), null, path);
});

test("у страницы тура своё название, текст и фото, скрипты на месте", () => {
  const [tour] = openTours();
  const [ru, en] = ["ru", "en"].map((lang) => tourPage(html, tour, lang));
  assert.ok(ru.includes(`<h1>${tour.title}</h1>`) && ru.includes(`property="og:image" content="${tour.image}"`));
  assert.ok(en.includes('<html lang="en">') && en.includes(`<h1>${tour.en.title}</h1>`));
  for (const page of [ru, en]) {
    assert.equal(page.match(/<title>/g).length, 1);
    assert.ok(page.includes('src="/src/main.jsx"') && page.includes("osh-guide-settings"));
  }
});

test("кавычки и скобки в тексте не ломают страницу", () => {
  const page = tourPage(html, { id: "x", title: '<b>"Тест" & Ко</b>', description: "д".repeat(300), image: "https://a.b/?x=1&y=2" }, "ru");
  assert.ok(page.includes("<h1>&lt;b&gt;&quot;Тест&quot; &amp; Ко&lt;/b&gt;</h1>") && page.includes("?x=1&amp;y=2"));
});
