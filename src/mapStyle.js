// Оформление карты — общее для сайта (src/OshMap.jsx) и телефона (mobile/):
// категории меток и стиль OpenFreeMap, перекрашенный в палитру приложения.
import { Banknote, BedDouble, Camera, Coffee, Compass, Cross, Heart, Landmark, LifeBuoy, MoonStar, Pill, ShoppingBasket, Trees, UtensilsCrossed } from "lucide-react";
import { fallbackOf } from "./i18n";

// Цвет метки — по группе: туры (акцент), культура, еда, природа, сервисы.
export const C_TOUR = "#D4532B";
export const C_CULTURE = "#1E2638";
const C_FOOD = "#C98A1E";
const C_NATURE = "#4F7A55";
const C_HOTEL = "#4A6FA5";
const C_MONEY = "#3E8E7E";
const C_MED = "#C8102E";

// prio — кто важнее при наложении меток (меньше — важнее)
export const MAP_CATS = [
  { id: "tours", Icon: Compass, color: C_TOUR, prio: 0 },
  { id: "sight", Icon: Camera, color: C_CULTURE, prio: 1 },
  { id: "museum", Icon: Landmark, color: C_CULTURE, prio: 1 },
  { id: "mosque", Icon: MoonStar, color: C_CULTURE, prio: 2 },
  { id: "market", Icon: ShoppingBasket, color: C_FOOD, prio: 2 },
  { id: "cafe", Icon: Coffee, color: C_FOOD, prio: 3 },
  { id: "food", Icon: UtensilsCrossed, color: C_FOOD, prio: 3 },
  { id: "park", Icon: Trees, color: C_NATURE, prio: 3 },
  { id: "hotel", Icon: BedDouble, color: C_HOTEL, prio: 4 },
  { id: "atm", Icon: Banknote, color: C_MONEY, prio: 5 },
  { id: "pharmacy", Icon: Pill, color: C_MED, prio: 5 },
  { id: "hospital", Icon: Cross, color: C_MED, prio: 5 },
];

// быстрые кнопки под поиском, по порядку: личное → туры → группы (их состав — CAT_GROUPS в place-card.js)
export const MAP_GROUPS = [
  { id: "saved", Icon: Heart, color: C_TOUR },
  MAP_CATS.find((c) => c.id === "tours"),
  { id: "see", Icon: Camera, color: C_CULTURE },
  { id: "eat", Icon: UtensilsCrossed, color: C_FOOD },
  MAP_CATS.find((c) => c.id === "hotel"),
  { id: "need", Icon: LifeBuoy, color: C_MED },
];

export const CAT = Object.fromEntries([...MAP_GROUPS, ...MAP_CATS].map((c) => [c.id, c]));

// ── стиль карты в цветах приложения ─────────────────────────────

export const PALETTE = {
  light: {
    base: "positron",
    bg: "#F4EEE4",
    water: "#A5CFE4",
    park: "#CFE3B9",
    residential: "#F0E8DB",
    building: "#E2D5C1",
    buildingLine: "#CBBBA2",
    road: "#FFFFFF",
    casing: "#D9CBB5",
    major: "#FFE3A6",
    majorCasing: "#E0B357",
    majorFar: "#E0B357", // та же дорога издали (область целиком): обводки нет, виден только этот цвет
    rail: "#BFB3A2",
    text: "#544D43",
    strong: "#1E2638",
    halo: "#FFFFFF",
  },
  dark: {
    base: "dark",
    bg: "#12161F",
    water: "#1B3A55",
    park: "#1C3325",
    residential: "#161B25",
    building: "#242C3B",
    buildingLine: "#333D50",
    road: "#3B455A",
    casing: "#1C2230",
    major: "#6A5937",
    majorCasing: "#3A3326",
    majorFar: "#8A7444",
    rail: "#3B455A",
    text: "#BDB5A8",
    strong: "#EDE7DD",
    halo: "#12161F",
  },
};

// шрифт подписей — из самого стиля (его глифы точно есть на сервере), не курсив рек
export function styleFont(style) {
  const fonts = (style?.layers || []).map((l) => l.layout?.["text-font"]).filter((f) => typeof f?.[0] === "string");
  return fonts.find((f) => !/italic/i.test(f[0])) || ["Noto Sans Regular"];
}

// wrapUrl — как переписать адреса тайлов/шрифтов (веб: osh:// для офлайн-кэша, телефон — как есть)
export function recolor(style, theme, lang, wrapUrl = (u) => u) {
  const p = PALETTE[theme];
  const nameKey = lang === "ru" || fallbackOf(lang) === "ru" ? "name:ru" : `name:${lang}`;
  // щиты трасс (US/EU) в Оше не нужны и сыплют предупреждениями
  const layers = style.layers.filter((l) => !/shield/.test(l.id)).flatMap((src) => {
    const l = { ...src, paint: { ...(src.paint || {}) }, layout: { ...(src.layout || {}) } };
    const id = l.id;
    if (l.type === "background") l.paint["background-color"] = p.bg;
    else if (l.type === "fill") {
      if (/water/.test(id)) l.paint["fill-color"] = p.water;
      else if (/park|wood|grass/.test(id)) {
        l.paint["fill-color"] = p.park;
        delete l.paint["fill-pattern"]; // узор леса из спрайта не нужен (и в dark его нет)
      }
      else if (/residential/.test(id)) l.paint["fill-color"] = p.residential;
      else if (/building/.test(id)) {
        l.paint["fill-color"] = p.building;
        l.paint["fill-outline-color"] = p.buildingLine;
      }
    } else if (l.type === "line") {
      if (/waterway/.test(id)) l.paint["line-color"] = p.water;
      else if (/rail/.test(id)) l.paint["line-color"] = p.rail;
      // главные улицы и трассы — жёлтые с обводкой, как на привычных картах
      else if (/highway_(major|motorway)_subtle/.test(id)) l.paint = { ...l.paint, "line-color": p.majorFar, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1, 8, 2] };
      else if (/highway_(major|motorway).*casing/.test(id)) l.paint["line-color"] = p.majorCasing;
      else if (/highway_(major|motorway)/.test(id)) l.paint["line-color"] = p.major;
      else if (id === "highway_minor") {
        l.paint["line-color"] = p.road;
        l.paint["line-opacity"] = 1;
        // у обычных улиц в стиле нет обводки — кладём под них линию чуть шире
        const casing = { ...l, id: "highway_minor_casing", paint: { ...l.paint, "line-color": p.casing, "line-width": ["interpolate", ["exponential", 1.55], ["zoom"], 13, 2.8, 20, 24] } };
        return [casing, l];
      }
      else if (/casing/.test(id)) l.paint["line-color"] = p.casing;
      else if (/highway|road|path|pier/.test(id)) l.paint["line-color"] = p.road;
      else if (/boundary/.test(id)) l.paint["line-color"] = p.rail;
    } else if (l.type === "symbol" && l.layout["text-field"]) {
      const isPlace = /label_city|label_town|place_city|place_town/.test(id);
      l.paint["text-color"] = isPlace ? p.strong : p.text;
      l.paint["text-halo-color"] = p.halo;
      l.paint["text-halo-width"] = 1.4;
      // подписи улиц и районов — на языке интерфейса, если в OSM есть перевод
      if (JSON.stringify(l.layout["text-field"]).includes("name")) {
        l.layout["text-field"] = ["coalesce", ["get", nameKey], ["get", "name"]];
      }
    }
    return l;
  });
  // номера домов — вблизи
  layers.push({
    id: "housenumber",
    type: "symbol",
    source: "openmaptiles",
    "source-layer": "housenumber",
    minzoom: 16.5,
    layout: { "text-field": ["get", "housenumber"], "text-font": styleFont(style), "text-size": 10.5 },
    paint: { "text-color": p.text, "text-halo-color": p.building, "text-halo-width": 1 },
  });
  const sources = Object.fromEntries(
    Object.entries(style.sources).map(([k, v]) => {
      const s = { ...v };
      if (s.url) s.url = wrapUrl(s.url);
      if (s.tiles) s.tiles = s.tiles.map(wrapUrl);
      return [k, s];
    }),
  );
  const sprite = Array.isArray(style.sprite) ? style.sprite.map((x) => ({ ...x, url: wrapUrl(x.url) })) : wrapUrl(style.sprite);
  return { ...style, layers, sources, sprite, glyphs: wrapUrl(style.glyphs) };
}

