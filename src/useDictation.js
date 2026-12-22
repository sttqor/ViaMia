// Голосовой ввод в браузере (Chrome, Safari). Где его нет — кнопки микрофона не будет. Телефон — mobile/lib/useDictation.js.
import { useEffect, useRef, useState } from "react";
import { createSession } from "./dictation-session.js";

const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
export const canDictate = Boolean(Recognition);
const ERRORS = { "not-allowed": "mic", "service-not-allowed": "mic", "audio-capture": "mic", "language-not-supported": "voice", "no-speech": "quiet", network: "net" };

export function useDictation() {
  const [listening, setListening] = useState(false);
  const session = useRef(null);
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && session.current?.cancel();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      session.current?.cancel();
    };
  }, []);

  function start(lang, callbacks) {
    session.current?.cancel();
    window.speechSynthesis?.cancel(); // на айфоне после озвучки распознаватель глохнет; свой же голос в микрофон не нужен
    const r = new Recognition();
    const mine = createSession(r, { ...callbacks, onClose: () => setListening(false) });
    session.current = mine;
    r.lang = lang;
    r.interimResults = true;
    r.onstart = mine.started;
    r.onresult = (e) => mine.text([...e.results].map((x) => x[0].transcript).join(" ").trim());
    r.onerror = (e) => e.error !== "aborted" && mine.fail(ERRORS[e.error] ?? "voice");
    r.onend = mine.ended;
    setListening(true);
    try {
      r.start();
    } catch {
      mine.fail("voice");
    }
  }
  return { listening, start, stop: () => session.current?.stop() };
}
