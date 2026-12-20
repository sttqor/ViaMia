// Озвучка на телефоне: кыргызский голос ky → kk → ru с близкими буквами (как src/useSpeak.js на сайте), русский — русский.
import * as Speech from "expo-speech";
import { toRussianSounds } from "../../src/home-data";

let voices = null;
export async function speakText(text, onDone, lang = "ky") {
  voices ??= Speech.getAvailableVoicesAsync().catch(() => []);
  const list = await voices;
  const by = (re) => list.find((v) => re.test(v.language));
  const own = lang === "ru" ? by(/^ru/i) : by(/^ky/i) || by(/^kk/i);
  const voice = own || by(/^ru/i);
  Speech.stop();
  Speech.speak(own || lang === "ru" ? text : toRussianSounds(text), {
    voice: voice?.identifier,
    language: voice?.language || "ru-RU",
    rate: 0.82,
    onDone,
    onStopped: onDone,
    onError: onDone,
  });
}
export const stopSpeech = () => Speech.stop();
