// Голосовой ввод в браузере (Chrome, Safari). Где его нет — кнопки микрофона не будет. Телефон — mobile/lib/useDictation.js.
import { useEffect, useRef, useState } from "react";

const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
export const canDictate = Boolean(Recognition);
const ERRORS = { "not-allowed": "mic", "service-not-allowed": "mic", "audio-capture": "mic", "language-not-supported": "voice", "no-speech": "quiet", network: "net" };

export function useDictation() {
  const [listening, setListening] = useState(false);
  const rec = useRef(null);
  useEffect(() => () => rec.current?.abort(), []);

  function start(lang, { onText, onDone, onError }) {
    rec.current?.abort();
    const r = new Recognition();
    rec.current = r;
    r.lang = lang;
    r.interimResults = true;
    let heard = "";
    let failed = false;
    r.onresult = (e) => {
      heard = [...e.results].map((x) => x[0].transcript).join(" ").trim();
      onText(heard);
    };
    r.onerror = (e) => {
      if (e.error === "aborted") return;
      failed = true;
      onError(ERRORS[e.error] ?? "voice");
    };
    r.onend = () => {
      if (rec.current !== r) return; // уже слушаем заново
      rec.current = null;
      setListening(false);
      if (heard && !failed) onDone(heard);
    };
    try {
      r.start();
      setListening(true);
    } catch {
      rec.current = null;
      onError("voice");
    }
  }
  return { listening, start, stop: () => rec.current?.stop() };
}
