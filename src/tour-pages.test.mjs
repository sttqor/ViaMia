// Ссылка на тур: адрес понимает приложение, а у страницы свой текст и фото для мессенджера и поиска
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openTours, tourPage } from "../scripts/tour-pages.mjs";
import { appPath, dayFromPath, dayUrl, tourFromPath, tourUrl } from "./place-card.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("адрес тура туда и обратно", () => {
  for (const lang of ["ru", "en", "ky"]) assert.equal(tourFromPath(new URL(tourUrl("self-ala-too", lang)).pathname), "self-ala-too");
  assert.equal(new URL(tourUrl("self-ala-too", "ru")).pathname, "/t/self-ala-too");
  for (const path of ["/", "/terms", "/t/", "/en", "/t/a/b", "/privacy"]) assert.equal(tourFromPath(path), null, path);
});

test("ссылка на день: точки по порядку, без мусора и повторов", () => {
  const url = dayUrl(["self-ala-too", "3f2a-b1"]);
  assert.deepEqual(dayFromPath(new URL(url).pathname), ["self-ala-too", "3f2a-b1"]);
  assert.deepEqual(dayFromPath("/d/a%2Cb,a,,c"), ["a", "b", "c"]);
  assert.equal(dayFromPath(`/d/${Array.from({ length: 90 }, (_, i) => `x${i}`).join(",")}`).length, 20);
  for (const path of ["/", "/d/", "/d/,", "/d/a/b", "/d/<x>", "/t/a"]) assert.equal(dayFromPath(path), null, path);
});

test("ссылка сайта открывает свой экран приложения, чужая — нет", () => {
  assert.equal(appPath(tourUrl("self-ala-too", "en")), "/tour/self-ala-too");
  assert.equal(appPath(`${tourUrl("x1", "ru")}?utm=1`), "/tour/x1");
  assert.equal(appPath(dayUrl(["a", "b"])), "/route?day=a,b");
  for (const url of ["viamia://ticket/OSH-1", "https://example.com/t/a", "https://osh-explorer2.vercel.app/terms", "/"]) assert.equal(appPath(url), null, url);
});

test("ссылки открывают приложение: адреса в app.json те же, что делает сайт; имя приложения совпадает с assetlinks", () => {
  const { android } = JSON.parse(readFileSync(new URL("../mobile/app.json", import.meta.url), "utf8")).expo;
  const [links] = JSON.parse(readFileSync(new URL("../public/.well-known/assetlinks.json", import.meta.url), "utf8"));
  assert.equal(links.target.package_name, android.package);
  for (const key of links.target.sha256_cert_fingerprints) assert.match(key, /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  const opens = (url) => {
    const { host, pathname } = new URL(url);
    return android.intentFilters[0].data.some((d) => d.host === host && (d.pathPrefix ? pathname.startsWith(d.pathPrefix) : new RegExp(`^${d.pathPattern}$`).test(pathname)));
  };
  for (const url of [tourUrl("x", "ru"), tourUrl("x", "en"), dayUrl(["a", "b"])]) assert.ok(opens(url), url);
  for (const path of ["/", "/privacy", "/?paid=1"]) assert.ok(!opens(`https://osh-explorer2.vercel.app${path}`), path);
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
