// Фото мест на карте из Wikimedia Commons → src/place-photos.json. Запуск: node scripts/fetch-photos.mjs
// Пары «место → файл» отобраны глазами: снято именно это место. Автоматом по координатам нельзя — рядом снимают что угодно.
import { readFileSync, writeFileSync } from "node:fs";

const PHOTOS = {
  n1788118485: "Manas statue (1) (30507326965).jpg",
  n4381937596: "Independence Monument, Osh.jpg",
  n9830262617: "Monument S.Ibraimov - panoramio.jpg",
  n12114293393: "Monument Zadneprovski - panoramio.jpg",
  n1842876338: "Сулайман-Тоо музей 2.jpg",
  w167423382: "Art School named after Gapar Aytiyevyeva.jpg",
  w212030676: "Museum of Fine Arts - panoramio (2).jpg",
  n5176016989: "Трехэтажная юрта. three-story yurt - panoramio.jpg",
  w173484145: "Old park - panoramio.jpg",
  w1185937580: "Snowy alley - panoramio.jpg",
  w479995618: "Square Cosmonauts - panoramio.jpg",
  w440066771: "Toktogul park - panoramio.jpg",
  w303976423: "Jayma Bazaar, Osh.jpg",
  w173484468: "Osh mosque.JPG",
  w371527545: "Бабурдун үйү.jpg",
};
const WIDTH = 500; // у Commons готовые размеры: 250, 330, 500, 960
const url = (p) => new URL(p, import.meta.url);
const text = (x) => (x?.value ?? "").replace(/<[^>]+>/g, "").trim();

const ids = new Set(JSON.parse(readFileSync(url("../src/places-osm.json"), "utf8")).map((p) => p.id));
const q = new URLSearchParams({
  format: "json", formatversion: "2", action: "query", prop: "imageinfo",
  iiprop: "url|extmetadata", iiurlwidth: String(WIDTH),
  titles: Object.values(PHOTOS).map((f) => `File:${f}`).join("|"),
});
const res = await fetch(`https://commons.wikimedia.org/w/api.php?${q}`, { headers: { "user-agent": "osh-guide-places-export/1.0" } });
if (!res.ok) throw new Error(`Commons ответил ${res.status}, повторить через минуту`);
const byTitle = new Map((await res.json()).query.pages.map((p) => [p.title, p.imageinfo?.[0]]));

const out = {};
for (const [id, file] of Object.entries(PHOTOS)) {
  const info = byTitle.get(`File:${file}`);
  if (!ids.has(id) || !info) throw new Error(`Нет места или файла: ${id} ${file}`);
  const { Artist, LicenseShortName } = info.extmetadata;
  out[id] = { src: info.thumburl.split("?")[0], page: info.descriptionurl, by: `${text(Artist)} · ${text(LicenseShortName)}` };
}
writeFileSync(url("../src/place-photos.json"), `${JSON.stringify(out, null, 1)}\n`);
console.log(`Фото: ${Object.keys(out).length}`);
