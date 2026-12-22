// Состояние переводчика — общее для сайта и телефона; рисуют его Translator.jsx и mobile/src/app/translate.js.
import { useEffect, useRef, useState } from "react";
import { translate } from "./translate";

const TIMEOUT_MS = 15_000; // сеть есть, а ответа нет — не ждать вечно

export function useTranslator(uiLang) {
  const [from, setFrom] = useState("auto");
  const [to, setTo] = useState(uiLang === "ky" ? "ru" : "ky");
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // "net" | "limit" | "mic" | "voice" | "quiet"
  const request = useRef(null);
  const target = useRef(to); // свежий выбор: запись голоса заканчивается позже, чем началась

  const reset = () => {
    request.current?.abort();
    setBusy(false);
    setResult("");
    setError(null);
  };
  useEffect(() => () => request.current?.abort(), []);

  async function run(value = text, source = from) {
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
      const out = await translate(clean, source, target.current, ctrl.signal);
      if (!ctrl.signal.aborted) setResult(out);
    } catch (e) {
      if (!ctrl.signal.aborted) setError(e.code === "limit" ? "limit" : "net");
    } finally {
      clearTimeout(timer);
      if (request.current === ctrl) setBusy(false);
    }
  }

  return {
    from, to, text, result, busy, error, setError, run,
    type: (v) => (reset(), setText(v)),
    pickFrom: (v) => (reset(), setFrom(v)),
    pickTo: (v) => {
      target.current = v;
      setTo(v);
      if (result || busy) run();
      else setError(null);
    },
  };
}
