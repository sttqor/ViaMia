// Голосовой ввод на телефоне (распознаёт система: Google / Apple) — тот же вид, что src/useDictation.js на сайте.
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { ExpoSpeechRecognitionModule as Recognition, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { createSession } from "../../src/dictation-session";
import { TERMS } from "../../src/speech-terms";

const ERRORS = { "not-allowed": "mic", "service-not-allowed": "mic", "audio-capture": "mic", "language-not-supported": "voice", "no-speech": "quiet", "speech-timeout": "quiet", network: "net" };
const engine = { stop: () => Recognition.stop(), abort: () => Recognition.abort() };

export function useDictation() {
  const [listening, setListening] = useState(false);
  const session = useRef(null);
  const turn = useRef(0); // пока отвечали на вопрос о микрофоне, могли уйти или нажать «стоп»
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "background" && session.current?.cancel());
    return () => {
      sub.remove();
      turn.current += 1;
      session.current?.cancel();
    };
  }, []);

  useSpeechRecognitionEvent("start", () => session.current?.started());
  useSpeechRecognitionEvent("result", (e) => session.current?.text(e.results[0]?.transcript));
  useSpeechRecognitionEvent("error", (e) => e.error !== "aborted" && session.current?.fail(ERRORS[e.error] ?? "voice"));
  useSpeechRecognitionEvent("end", () => session.current?.ended());

  async function start(lang, callbacks) {
    session.current?.cancel();
    session.current = null;
    const mine = ++turn.current;
    setListening(true);
    const { granted } = await Recognition.requestPermissionsAsync().catch(() => ({ granted: false }));
    if (mine !== turn.current) return;
    if (!granted) {
      setListening(false);
      callbacks.onError("mic");
      return;
    }
    session.current = createSession(engine, { ...callbacks, onClose: () => setListening(false) });
    try {
      Recognition.start({ lang, interimResults: true, continuous: false, contextualStrings: TERMS });
    } catch {
      session.current.fail("voice");
    }
  }

  function stop() {
    if (session.current) return session.current.stop();
    turn.current += 1;
    return setListening(false);
  }
  return { listening, start, stop };
}
