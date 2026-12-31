// Перевод сообщения и «моя точка» в чате брони. Общее для сайта и телефона.
import { useCallback, useRef, useState } from "react";
import { translate } from "../translate.js";

const CYRILLIC = new Set(["ru", "ky", "kk"]);
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

// письмо другое, чем у языка человека, — «Перевести» сразу под сообщением; то же письмо — только в меню
export function foreignScript(text, lang) {
  if (CJK.test(text)) return !["zh", "ja", "ko"].includes(lang);
  const cyr = (text.match(/[а-яёңөүәғқұһі]/gi) || []).length;
  const lat = (text.match(/[a-z]/gi) || []).length;
  if (cyr + lat < 2) return false;
  if (["zh", "ja", "ko"].includes(lang)) return true;
  return CYRILLIC.has(lang) ? lat > cyr : cyr > lat;
}

// почту, ссылки, @ники и телефоны переводчику не отдаём: вместо них [1], [2]… и возвращаем в готовый перевод
const CONTACT = /https?:\/\/\S+|[^\s@]+@[^\s@]+\.[^\s@]+|@\w{4,}|\+?\d[\d\s()-]{6,}\d/g;
export function maskContacts(text) {
  const kept = [];
  return { masked: text.replace(CONTACT, (m) => `[${kept.push(m)}]`), restore: (s) => s.replace(/\[\s?(\d+)\s?\]/g, (all, n) => kept[n - 1] ?? all) };
}
export async function translateMessage(text, lang) {
  const { masked, restore } = maskContacts(text);
  return restore(await translate(masked, "Autodetect", lang));
}

/** Переводы открытых сообщений: { [id]: { of, text } | { of, busy } | { of, error } }; повторный вызов прячет перевод. */
export function useMessageTranslate(lang) {
  const [done, setDone] = useState({});
  const shown = useRef(done);
  const put = useCallback((id, v) => {
    shown.current = { ...shown.current, [id]: v };
    setDone(shown.current);
  }, []);
  const toggle = useCallback(async (m) => {
    const now = shown.current[m.id];
    if (now?.of === m.body && now.busy) return;
    if (now?.of === m.body && now.text) return put(m.id, undefined);
    put(m.id, { of: m.body, busy: true });
    try {
      put(m.id, { of: m.body, text: await translateMessage(m.body, lang) });
    } catch (err) {
      put(m.id, { of: m.body, error: err?.code === "limit" ? "tr.err.limit" : "chat.actionFailed" });
    }
  }, [lang, put]);
  return [done, toggle];
}

// точка — обычный текст «📍 40.52964, 72.79861»: старые версии покажут координаты, новые — кнопку карты
export const pointText = ([lng, lat]) => `📍 ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
export function pointOf(body) {
  const m = /^📍 (-?\d{1,2}\.\d+), (-?\d{1,3}\.\d+)$/.exec((body || "").trim());
  return m && { lat: Number(m[1]), lng: Number(m[2]) };
}
