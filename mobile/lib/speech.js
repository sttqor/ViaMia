// Озвучка на телефоне: фразы из карточек — готовые кыргызские записи (src/phrase-audio), остальное и пока записи нет — системный
// голос ky → kk → ru с близкими буквами (как src/useSpeak.js на сайте), русский — русский.
import * as Speech from "expo-speech";
import { createVideoPlayer } from "expo-video"; // уже есть в сборке (заставка), играет и mp3
import { speechLang } from "../../src/translate";
import { phraseAudio, toRussianSounds } from "../../src/home-data";

const recordings = require.context("../../src/phrase-audio", false, /\.mp3$/);
const recordingOf = (text) => {
  const key = `./${phraseAudio(text)}.mp3`;
  return recordings.keys().includes(key) ? recordings(key) : null;
};

let voices = null;
let turn = 0; // номер последнего нажатия: опоздавший голос не говорит поверх нового
let stopRecording = null;

export async function speakText(text, onDone, lang = "ky") {
  stopSpeech();
  const mine = turn;
  const recording = lang === "ky" && recordingOf(text);
  // запись не открылась — читает системный голос
  if (recording) playRecording(recording, onDone, () => synthesize(text, onDone, lang, mine));
  else await synthesize(text, onDone, lang, mine);
}

export function stopSpeech() {
  turn += 1;
  stopRecording?.();
  Speech.stop();
}

function playRecording(source, onDone, onFail) {
  const player = createVideoPlayer(source);
  const finish = (after) => {
    if (stopRecording !== stop) return;
    stopRecording = null;
    player.release();
    after?.();
  };
  const stop = () => finish(onDone);
  stopRecording = stop;
  player.addListener("playToEnd", stop);
  player.addListener("statusChange", ({ status }) => status === "error" && finish(onFail));
  player.play();
}

async function synthesize(text, onDone, lang, mine) {
  voices ??= Speech.getAvailableVoicesAsync().catch(() => []);
  const list = await voices;
  if (mine !== turn) return onDone?.();
  const by = (re) => list.find((v) => re.test(v.language));
  // другие языки читает свой голос; нет его — система подберёт по коду языка
  const own = lang === "ky" ? by(/^ky/i) || by(/^kk/i) : by(new RegExp(`^${lang}\\b`, "i"));
  const voice = own || (lang === "ky" ? by(/^ru/i) : null);
  Speech.speak(own || lang !== "ky" ? text : toRussianSounds(text), {
    voice: voice?.identifier,
    language: voice?.language || speechLang(lang === "ky" ? "ru" : lang),
    rate: 0.82,
    onDone,
    onStopped: onDone,
    onError: onDone,
  });
}
