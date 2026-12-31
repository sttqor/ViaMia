// Страница каждой прогулки открытых городов на всех языках: /t/ID, /en/t/ID … Та же index.html, но со своим названием, текстом
// и фото — ссылка в мессенджере показывает карточку, поисковик читает текст. Плюс sitemap.xml. Запускает `npm run build` после vite.
// shortcut: города — из запасного списка src/cities.js; открыли город в базе — поменять ему status и там
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { argv } from "node:process";
import { pathToFileURL } from "node:url";
import { CITIES, cityName, inCity, openCities, regionsOf } from "../src/cities.js";
import { LANGUAGES, loadLang, localize } from "../src/i18n.js";
import { SITE, tourUrl } from "../src/place-card.js";
import { SELF_TOURS } from "../src/selfTours.js";

const LANGS = LANGUAGES.map((l) => l.code);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const short = (s, max = 200) => (s.length <= max ? s : `${s.slice(0, max).replace(/\s+\S*$/, "")}…`);

function swap(html, re, text) {
  if (!re.test(html)) throw new Error(`index.html: не нашёл ${re}`);
  return html.replace(re, () => text);
}

export const openTours = () => SELF_TOURS.filter((x) => openCities(CITIES).some((c) => inCity(x, c.id)));

export function tourPage(html, raw, lang) {
  const tour = localize(raw, lang);
  const city = cityName(CITIES, regionsOf(raw)[0], lang);
  const [title, text] = [esc(`${tour.title} · ${city} — ViaMia`), esc(short(tour.description))];
  const head = [
    `<title>${title}</title>`,
    `<meta name="description" content="${text}" />`,
    `<link rel="canonical" href="${tourUrl(raw.id, lang)}" />`,
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${tourUrl(raw.id, l)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${tourUrl(raw.id, "en")}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="ViaMia" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${text}" />`,
    `<meta property="og:url" content="${tourUrl(raw.id, lang)}" />`,
    `<meta property="og:image" content="${esc(tour.image)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join("\n    ");
  const body = [
    `<h1>${esc(tour.title)}</h1>`,
    `<p>${esc(city)}</p>`,
    `<img src="${esc(tour.image)}" alt="${esc(tour.title)}" width="960" />`,
    `<p>${esc(tour.description)}</p>`,
    `<ul>${(tour.highlights || []).map((h) => `<li>${esc(h)}</li>`).join("")}</ul>`,
    `<p><a href="/">ViaMia</a></p>`,
  ].join("\n      ");
  let page = swap(html, /<html lang="ru">/, `<html lang="${lang}">`);
  page = swap(page, /<!-- превью[^]*?<!-- \/превью -->/, head);
  return swap(page, /<div id="root">[^]*?<\/div>/, `<div id="root">\n      ${body}\n    </div>`);
}

if (argv[1] && import.meta.url === pathToFileURL(argv[1]).href) {
  const dist = new URL("../dist/", import.meta.url);
  const html = readFileSync(new URL("index.html", dist), "utf8");
  await Promise.all(LANGS.map(loadLang));
  const urls = ["/", "/about.html", "/privacy", "/terms"].map((p) => SITE + p);
  for (const tour of openTours()) {
    for (const lang of LANGS) {
      const url = tourUrl(tour.id, lang);
      const dir = new URL(`${url.slice(SITE.length + 1)}/`, dist);
      mkdirSync(dir, { recursive: true });
      writeFileSync(new URL("index.html", dir), tourPage(html, tour, lang));
      urls.push(url);
    }
  }
  writeFileSync(new URL("sitemap.xml", dist), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${esc(u)}</loc></url>`).join("\n")}\n</urlset>\n`);
  console.log(`страницы туров и sitemap.xml: ${urls.length} адресов`);
}
