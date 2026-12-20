// Голосовой ввод на телефоне (распознаёт система: Google / Apple) — тот же вид, что src/useDictation.js на сайте.
import { useEffect, useRef, useState } from "react";
import { ExpoSpeechRecognitionModule as Recognition, useSpeechRecognitionEvent } from "expo-speech-recognition";

const ERRORS = { "not-allowed": "mic", "service-not-allowed": "mic", "audio-capture": "mic", "language-not-supported": "voice", "no-speech": "quiet", "speech-timeout": "quiet", network: "net" };

export function useDictation() {
  const [listening, setListening] = useState(false);
  const job = useRef(null); // { onText, onDone, onError, heard, failed }
  useEffect(
    () => () => {
      job.current = null;
      Recognition.abort();
    },
    [],
  );

  useSpeechRecognitionEvent("result", (e) => {
    if (!job.current) return;
    job.current.heard = e.results[0]?.transcript ?? job.current.heard;
    job.current.onText(job.current.heard);
  });
  useSpeechRecognitionEvent("error", (e) => {
    if (!job.current || e.error === "aborted") return;
    job.current.failed = true;
    job.current.onError(ERRORS[e.error] ?? "voice");
  });
  useSpeechRecognitionEvent("end", () => {
    const done = job.current;
    job.current = null;
    setListening(false);
    if (done?.heard && !done.failed) done.onDone(done.heard);
  });

  async function start(lang, { onText, onDone, onError }) {
    const mine = { onText, onDone, onError, heard: "", failed: false };
    job.current = mine;
    setListening(true);
    const fail = (code) => {
      if (job.current !== mine) return;
      job.current = null;
      setListening(false);
      onError(code);
    };
    try {
      const { granted } = await Recognition.requestPermissionsAsync();
      if (!granted) return fail("mic");
      if (job.current !== mine) return undefined; // ушли с экрана, пока отвечали на вопрос
      Recognition.start({ lang, interimResults: true, continuous: false });
    } catch {
      fail("voice");
    }
    return undefined;
  }
  return { listening, start, stop: () => Recognition.stop() };
}
