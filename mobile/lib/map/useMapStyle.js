import { useEffect, useMemo, useState } from "react";
import NetInfo from "@react-native-community/netinfo";
import { PALETTE, recolor, styleFont } from "../../../src/mapStyle";
import { useContent } from "../../../src/content-context";
import { useSettings } from "../../../src/settings-context";
import { useColors } from "../theme";
import { offlineTiles } from "./offline";

const cache = new globalThis.Map(); // стиль OpenFreeMap по теме — грузим один раз на всё приложение

async function fetchStyle(base, key) {
  const r = await fetch(`https://tiles.openfreemap.org/styles/${base}`);
  if (!r.ok) throw new Error(String(r.status));
  const s = await r.json();
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    /* не сохранили — не страшно */
  }
  return s;
}

// прошлый стиль из хранилища — сразу (медленную сеть не ждём, без интернета карта тоже открывается),
// свежий скачивается следом и пригодится в следующий раз
async function loadStyle(base) {
  const key = `osh-map-style-${base}`;
  const net = fetchStyle(base, key);
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(key));
  } catch {
    /* нет хранилища или запись испорчена */
  }
  if (!saved) return net;
  net.catch(() => {}); // нет сети — работаем на сохранённом
  return saved;
}

// Без сети — та версия тайлов, что скачана: сервер раз в неделю меняет версию в адресах, и по свежему списку скачанное не находится.
// Сеть появилась — до следующего открытия карты версию не меняем, иначе в горах карта мигала бы при каждом обрыве.
function useOfflineTiles() {
  const { city } = useContent();
  const [offline, setOffline] = useState(false);
  useEffect(() => NetInfo.addEventListener((s) => (s.isConnected === false || s.isInternetReachable === false) && setOffline(true)), []);
  return offline ? offlineTiles(city.id) : null;
}

const pinTiles = (style, tiles) => ({
  ...style,
  sources: Object.fromEntries(Object.entries(style.sources).map(([k, s]) => [k, s.type === "vector" ? { type: "vector", tiles: [tiles], minzoom: 0, maxzoom: 14, attribution: s.attribution } : s])),
});

// стиль карты в палитре приложения (как recolor() в src/OshMap.jsx); retry — повторить после ошибки
export function useMapStyle(retry = 0) {
  const { lang } = useSettings();
  const c = useColors();
  const theme = c.dark ? "dark" : "light";
  const [style, setStyle] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let off = false;
    const base = PALETTE[theme].base;
    if (!cache.has(base)) cache.set(base, loadStyle(base));
    cache
      .get(base)
      .then((s) => !off && (setStyle(recolor(s, theme, lang)), setFailed(false)))
      .catch(() => {
        cache.delete(base);
        if (!off) setFailed(true);
      });
    return () => {
      off = true;
    };
  }, [theme, lang, retry]);

  const tiles = useOfflineTiles();
  const font = useMemo(() => styleFont(style), [style]);
  const json = useMemo(() => style && JSON.stringify(tiles ? pinTiles(style, tiles) : style), [style, tiles]);
  return { style, json, font, failed, theme };
}
