import { useEffect, useMemo, useState } from "react";
import { PALETTE, recolor, styleFont } from "../../../src/mapStyle";
import { useSettings } from "../../../src/settings-context";
import { useColors } from "../theme";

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

  const font = useMemo(() => styleFont(style), [style]);
  const json = useMemo(() => style && JSON.stringify(style), [style]);
  return { style, json, font, failed, theme };
}
