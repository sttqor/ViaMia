import { useEffect, useMemo, useState } from "react";
import { PALETTE, recolor } from "../../../src/mapStyle";
import { useSettings } from "../../../src/settings-context";
import { useColors } from "../theme";

const cache = new globalThis.Map(); // стиль OpenFreeMap по теме — грузим один раз на всё приложение

// стиль из сети; последний удачный — в хранилище, чтобы карта (и офлайн-пакет) открывалась без интернета
async function loadStyle(base) {
  const key = `osh-map-style-${base}`;
  try {
    const s = await fetch(`https://tiles.openfreemap.org/styles/${base}`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
    try {
      localStorage.setItem(key, JSON.stringify(s));
    } catch {
      /* не сохранили — не страшно */
    }
    return s;
  } catch (err) {
    let saved = null;
    try {
      saved = localStorage.getItem(key);
    } catch {
      /* нет хранилища */
    }
    if (saved) return JSON.parse(saved);
    throw err;
  }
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

  // шрифт подписей — тот, что есть в стиле (как styleFont в src/OshMap.jsx)
  const font = useMemo(() => {
    for (const l of style?.layers || []) {
      const f = l.layout?.["text-font"];
      if (Array.isArray(f) && typeof f[0] === "string") return f;
    }
    return ["Noto Sans Regular"];
  }, [style]);
  const json = useMemo(() => style && JSON.stringify(style), [style]);
  return { style, json, font, failed, theme };
}
