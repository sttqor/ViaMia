// Состояние переводчика — общее для сайта и телефона; рисуют его Translator.jsx и mobile/src/app/translate.js.
// Две стороны, как в разговоре: langs — их языки, side — кто сейчас говорит; перевод всегда на язык второй стороны.
import { useEffect, useRef, useState } from "react";
import { translate } from "./translate";

const HISTORY_KEY = "osh-tr-history"; // только на устройстве; чистится кнопкой и при выходе из аккаунта (AuthProvider)
const HISTORY_MAX = 10;
const same = (a, b) => a.from === b.from && a.to === b.to && a.text === b.text;

function readHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(list) ? list.filter((x) => x?.text && x.result && x.from && x.to).slice(0, HISTORY_MAX) : [];
  } catch {
    return [];
  }
}

const TIMEOUT_MS = 15_000; // сеть есть, а ответа нет — не ждать вечно
const pairOf = (langs, side) => [langs[side], langs[1 - side]];

export function useTranslator(uiLang) {
  const [langs, setLangs] = useState([uiLang, uiLang === "ky" ? "ru" : "ky"]);
  const [side, setSide] = useState(0);
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // "net" | "limit" | "mic" | "voice" | "quiet"
  const [history, setHistory] = useState(readHistory);
  const request = useRef(null);
  const [from, to] = pairOf(langs, side);

  const reset = () => {
    request.current?.abort();
    setBusy(false);
    setResult("");
    setError(null);
  };
  useEffect(() => () => request.current?.abort(), []);

  const keep = (list) => {
    setHistory(list);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
    } catch {
      // память занята — недавние останутся до закрытия экрана
    }
  };
  // готовая фраза или недавний перевод: показать сразу, без сети
  const show = (e) => {
    reset();
    setLangs([e.from, e.to]);
    setSide(0);
    setText(e.text);
    setResult(e.result);
  };

  // pair передают, когда языки только что сменились: в состоянии ещё старые
  async function run(value = text, pair = [from, to]) {
    reset();
    const clean = value.trim();
    if (!clean) return;
    const entry = { from: pair[0], to: pair[1], text: clean };
    const known = history.find((h) => same(h, entry));
    if (known) return setResult(known.result);
    const ctrl = new AbortController();
    request.current = ctrl;
    setBusy(true);
    const timer = setTimeout(() => {
      setError("net");
      ctrl.abort();
    }, TIMEOUT_MS);
    try {
      const out = await translate(clean, ...pair, ctrl.signal);
      if (!ctrl.signal.aborted) {
        setResult(out);
        keep([{ ...entry, result: out }, ...history.filter((h) => !same(h, entry))].slice(0, HISTORY_MAX));
      }
    } catch (e) {
      if (!ctrl.signal.aborted) setError(e.code === "limit" ? "limit" : "net");
    } finally {
      clearTimeout(timer);
      if (request.current === ctrl) setBusy(false);
    }
  }

  return {
    langs, side, from, to, text, result, busy, error, setError, run, show, history,
    clearHistory: () => keep([]),
    type: (v) => (reset(), setText(v)),
    // выбрали язык второй стороны — стороны меняются языками
    pick: (i, code) => {
      const next = langs.map((l, j) => (j === i ? code : l === code ? langs[i] : l));
      setLangs(next);
      if (result || busy) run(text, pairOf(next, side));
      else setError(null);
    },
    // теперь пишет другая сторона; переведённое уже не нужно, а набранное ещё не переводили — оставляем
    turn: () => {
      if (result) setText("");
      reset();
      setSide(1 - side);
    },
    // говорит сторона i: что услышим, переводим сразу на язык второй
    speakAs: (i) => {
      reset();
      setText("");
      setSide(i);
      return pairOf(langs, i);
    },
  };
}
