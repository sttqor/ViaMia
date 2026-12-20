// Озвучка: синтез речи браузера / системы. Кыргызского голоса почти нигде нет. Порядок: кыргызский → казахский (те же буквы ң ө ү)
// → русский с заменой кыргызских букв на близкие русские.
import { useCallback, useEffect, useState } from "react";
import { toRussianSounds } from "./home-data";

export const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

function pickVoice(lang) {
  const voices = window.speechSynthesis.getVoices();
  const by = (re) => voices.find((v) => re.test(v.lang));
  const native = lang === "ru" ? by(/^ru/i) : by(/^ky/i) || by(/^kk/i);
  if (native) return { voice: native, native: true };
  return { voice: by(/^ru/i) || null, native: lang === "ru" };
}

export function useSpeak() {
  const [speaking, setSpeaking] = useState(null);

  useEffect(() => {
    if (!canSpeak) return;
    // голоса в Chrome приходят не сразу — прогреваем список
    window.speechSynthesis.getVoices();
    const synth = window.speechSynthesis;
    const warm = () => synth.getVoices();
    synth.addEventListener?.("voiceschanged", warm);
    return () => {
      synth.removeEventListener?.("voiceschanged", warm);
      synth.cancel();
    };
  }, []);

  const speak = useCallback((id, text, lang = "ky") => {
    if (!canSpeak) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const { voice, native } = pickVoice(lang);
    const u = new SpeechSynthesisUtterance(native ? text : toRussianSounds(text));
    if (voice) u.voice = voice;
    u.lang = voice?.lang || "ru-RU";
    u.rate = 0.82;
    u.onend = () => setSpeaking((s) => (s === id ? null : s));
    u.onerror = u.onend;
    setSpeaking(id);
    synth.speak(u);
  }, []);

  return { speaking, speak };
}
