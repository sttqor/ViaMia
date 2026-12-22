// Состояние переводчика — общее для сайта и телефона; рисуют его Translator.jsx и mobile/src/app/translate.js.
// Две стороны, как в разговоре: langs — их языки, side — кто сейчас говорит; перевод всегда на язык второй стороны.
import { useEffect, useRef, useState } from "react";
import { translate } from "./translate";

const TIMEOUT_MS = 15_000; // сеть есть, а ответа нет — не ждать вечно
const pairOf = (langs, side) => [langs[side], langs[1 - side]];

export function useTranslator(uiLang) {
  const [langs, setLangs] = useState([uiLang, uiLang === "ky" ? "ru" : "ky"]);
  const [side, setSide] = useState(0);
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // "net" | "limit" | "mic" | "voice" | "quiet"
  const request = useRef(null);
  const [from, to] = pairOf(langs, side);

  const reset = () => {
    request.current?.abort();
    setBusy(false);
    setResult("");
    setError(null);
  };
  useEffect(() => () => request.current?.abort(), []);

  // pair передают, когда языки только что сменились: в состоянии ещё старые
  async function run(value = text, pair = [from, to]) {
    reset();
    const clean = value.trim();
    if (!clean) return;
    const ctrl = new AbortController();
    request.current = ctrl;
    setBusy(true);
    const timer = setTimeout(() => {
      setError("net");
      ctrl.abort();
    }, TIMEOUT_MS);
    try {
      const out = await translate(clean, ...pair, ctrl.signal);
      if (!ctrl.signal.aborted) setResult(out);
    } catch (e) {
      if (!ctrl.signal.aborted) setError(e.code === "limit" ? "limit" : "net");
    } finally {
      clearTimeout(timer);
      if (request.current === ctrl) setBusy(false);
    }
  }

  return {
    langs, side, from, to, text, result, busy, error, setError, run,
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
