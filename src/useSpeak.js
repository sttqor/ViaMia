// Озвучка: фразы из карточек — готовые кыргызские записи (src/phrase-audio), остальное и пока записи нет — синтез речи браузера / системы. Кыргызского голоса почти нигде нет. Порядок: кыргызский → казахский (те же буквы ң ө ү)
// → русский с заменой кыргызских букв на близкие русские.
import { useCallback, useEffect, useRef, useState } from "react";
import { speechLang } from "./translate";
import { phraseAudio, toRussianSounds } from "./home-data";

const RECORDINGS = import.meta.glob("./phrase-audio/*.mp3", { eager: true, query: "?url", import: "default" });
export const recordingOf = (text) => RECORDINGS[`./phrase-audio/${phraseAudio(text)}.mp3`];

export const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

function pickVoice(lang) {
  const voices = window.speechSynthesis.getVoices();
  const by = (re) => voices.find((v) => re.test(v.lang));
  // другие языки читает свой голос; нет его — система подберёт по коду языка
  if (lang !== "ky") return { voice: by(new RegExp(`^${lang}\\b`, "i")) || null, native: true };
  const native = by(/^ky/i) || by(/^kk/i);
  if (native) return { voice: native, native: true };
  return { voice: by(/^ru/i) || null, native: false };
}

export function useSpeak() {
  const [speaking, setSpeaking] = useState(null);
  const audio = useRef(null);

  useEffect(() => () => audio.current?.pause(), []);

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

  const synthesize = useCallback((id, text, lang) => {
    if (!canSpeak) return setSpeaking(null);
    const synth = window.speechSynthesis;
    synth.cancel();
    const { voice, native } = pickVoice(lang);
    const u = new SpeechSynthesisUtterance(native ? text : toRussianSounds(text));
    if (voice) u.voice = voice;
    u.lang = voice?.lang || speechLang(lang === "ky" ? "ru" : lang);
    u.rate = 0.82;
    u.onend = () => setSpeaking((s) => (s === id ? null : s));
    u.onerror = u.onend;
    setSpeaking(id);
    synth.speak(u);
  }, []);

  const speak = useCallback((id, text, lang = "ky") => {
    audio.current?.pause();
    audio.current = null;
    const url = lang === "ky" && recordingOf(text);
    if (!url) return synthesize(id, text, lang);
    if (canSpeak) window.speechSynthesis.cancel();
    const a = new Audio(url);
    audio.current = a;
    a.onended = () => setSpeaking((s) => (s === id ? null : s));
    a.onerror = a.onended; // связь оборвалась посреди записи
    setSpeaking(id);
    // запись не открылась — читает системный голос; уже нажали другую — молчим
    a.play().catch(() => audio.current === a && synthesize(id, text, lang));
  }, [synthesize]);

  // на айфоне после озвучки распознаватель глохнет — перед микрофоном замолкаем
  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    if (canSpeak) window.speechSynthesis.cancel();
    setSpeaking(null);
  }, []);

  return { speaking, speak, stop };
}
