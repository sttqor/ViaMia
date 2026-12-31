// Фото мест на карте из Wikimedia Commons → src/place-photos.json. Запуск: node scripts/fetch-photos.mjs
// Пары «место → файл» отобраны глазами: снято именно это место. Автоматом по координатам нельзя — рядом снимают что угодно.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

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
  // Бишкек
  w36823758: "Kyrgyz State Historical Museum, Ala Too Square, Bishkek, Kyrgyzstan.jpg",
  n283552642: "Ala Too Square Bishkek 2021.jpg",
  w1485575515: "Lenin Statue in Bishkek.jpg",
  n1184709815: "Bishkek 03-2016 img50 Eternal flame at Victory Square.jpg",
  n861946685: "Statue of Kurmanjan Datka in Bishkek 2.jpg",
  n3559189846: "Statue of Ivan Panfilov in Bishkek.jpg",
  n4191858915: "Statue of Gandhi in Bishkek.jpg",
  n3442270061: "Statue of Cholponbek Bazarbayev in Bishkek.jpg",
  w189034556: "Бишкектеги борбордук мечит (2025-01-08).jpg",
  r4775068: "Osh bazaar Bishkek.jpg",
  n4085389965: "Зоологический музей Биолого-почвенного института НАН Киргизии.jpg",
  n4409553890: "The appearance of the Alykul Osmonov house museum.jpg",
  r2348664: "National Museum of Fine Arts Gapar Aitiev, 2024-09-11.jpg",
  w49130695: "Бишкек. Дом-музей М. В. Фрунзе.jpg",
  // Чуй
  w163524875: "Burana Tower 02.jpg",
  w397675838: "Burana Tower Museum.jpg",
  w397675834: "Burana Tower site 13.jpg",
  n6472315881: "MiG-23 on display in Tokmok (3968850428).jpg",
  n6036433485: "Ruins of Nevkat.jpg",
  n6270033785: "Boom Gorge 02.jpg",
  n9064240418: "Ала-Арча сверху (1).jpg",
  // Иссык-Куль
  w392412106: "Каракол, дунганская мечеть сверху (1).jpg",
  n2789840480: "Каракол, музей истории сверху (1).jpg",
  w434950512: "Holy Trinity Church, Karakol.jpg",
  n4545397727: "Statue of Tagay-Biy in Karakol.jpg",
  w336024844: "Przhevalsky museum.JPG",
  n3005732833: "Пристань-Пржевальск. Памятник Н. М. Пржевальскому.jpg",
  w711390453: "Пристань-Пржевальск. Музей К. Карасаева.jpg",
  n3431104164: "Пристань-Пржевальск. Памятник К. Карасаеву.jpg",
  w336207413: "Mosque in Yrdyk 01.jpg",
  n485659187: "20240413 123835 CholponAta-Museum 301dpi.jpg",
  w1121189373: "Petroglyph Museum of Cholpon-Ata 06.jpg",
  w1117765250: "Rux Ordo from the SE.jpg",
  w1157862293: "Иссык-Кульская область, каньон Сказка сверху (1).jpg",
  n5017059611: "Broken Heart at Djeti-Oguz (3976717406).jpg",
  n8629137128: "Barskoon. Gagarin. On the way to Waterfall.jpg",
  n12201856601: "Barskoön Waterfall.jpg",
  // Нарын
  w353624535: "Tash Rabat in mountains.jpg",
  n5789703453: "Kol-Suu.jpg",
  n4142504146: "Mausoleum Taylak and Atantai Batyr (1).jpg",
  n6881322645: "Moldo ashuu.jpg",
  n4235495689: "Song-Kul 2015 01.jpg",
  // Джалал-Абад
  n4176034689: "Walnut forest Arslanbob.jpg",
  n5894709686: "Panorama in Arslanbob.jpg",
  w1235250670: "Saimaluu-Tash petroglyph 04.jpg",
  // Талас
  w1159347481: "Manas Mausoleum 2024.jpg",
  n12064901969: "Kirow Talsperre 1.jpg",
  n4249882916: "Burgo Batyr.jpg",
};
const WIDTH = 500; // у Commons готовые размеры: 250, 330, 500, 960
const url = (p) => new URL(p, import.meta.url);
const text = (x) => (x?.value ?? "").replace(/<[^>]+>/g, "").trim();

// Места Оша — файл, остальных городов — данные внутри миграций *_places.sql
const migrations = url("../supabase/migrations/");
const lists = readdirSync(migrations).filter((f) => f.endsWith("_places.sql")).map((f) => readFileSync(new URL(f, migrations), "utf8").split("$places$")[1]);
const ids = new Set([readFileSync(url("../src/places-osm.json"), "utf8"), ...lists].flatMap((x) => JSON.parse(x)).map((p) => p.id));
const byTitle = new Map();
const files = Object.values(PHOTOS);
for (let i = 0; i < files.length; i += 40) { // за раз Commons отдаёт до 50
  const q = new URLSearchParams({
    format: "json", formatversion: "2", action: "query", prop: "imageinfo",
    iiprop: "url|extmetadata", iiurlwidth: String(WIDTH),
    titles: files.slice(i, i + 40).map((f) => `File:${f}`).join("|"),
  });
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${q}`, { headers: { "user-agent": "osh-guide-places-export/1.0" } });
  if (!res.ok) throw new Error(`Commons ответил ${res.status}, повторить через минуту`);
  for (const p of (await res.json()).query.pages) byTitle.set(p.title, p.imageinfo?.[0]);
}

const out = {};
for (const [id, file] of Object.entries(PHOTOS)) {
  const info = byTitle.get(`File:${file}`);
  if (!ids.has(id) || !info) throw new Error(`Нет места или файла: ${id} ${file}`);
  const { Artist, LicenseShortName } = info.extmetadata;
  out[id] = { src: info.thumburl.split("?")[0], page: info.descriptionurl, by: `${text(Artist)} · ${text(LicenseShortName)}` };
}
writeFileSync(url("../src/place-photos.json"), `${JSON.stringify(out, null, 1)}\n`);
console.log(`Фото: ${Object.keys(out).length}`);
