// Сторож голосового ввода — общий для сайта и телефона. Система иногда не присылает ни ошибку, ни «конец» (айфон, android без
// сервиса Google), и экран «слушал» бы вечно: здесь каждая запись заканчивается сама — текстом или понятной ошибкой.
import { fixTerms } from "./speech-terms.js";

export const NO_START_MS = 10_000; // в это время входит вопрос браузера про микрофон
export const NO_SPEECH_MS = 8_000;
export const SILENCE_MS = 3_000; // человек договорил
export const NO_END_MS = 1_500; // попросили закончить, а система молчит

// engine: { stop, abort }; на каждую запись — ровно один onClose и потом не больше одного из onDone / onError
export function createSession(engine, { onText, onDone, onError, onClose }) {
  let heard = "";
  let started = false;
  let closed = false;
  let stopping = false; // уже попросили закончить: события больше не продлевают запись
  let timer;
  const wait = (ms, next) => {
    clearTimeout(timer);
    timer = setTimeout(next, ms);
  };
  const close = () => {
    closed = true;
    clearTimeout(timer);
    onClose();
  };
  const finish = (code) => {
    if (closed) return;
    close();
    if (code || !heard) onError(code ?? "quiet");
    else onDone(heard);
  };
  const cancel = () => {
    if (closed) return;
    close();
    engine.abort();
  };
  const stop = () => {
    if (closed || stopping) return;
    stopping = true;
    wait(NO_END_MS, () => {
      finish();
      engine.abort();
    });
    engine.stop();
  };
  wait(NO_START_MS, () => {
    finish("start");
    engine.abort();
  });
  return {
    started: () => {
      if (closed || started || stopping) return;
      started = true;
      wait(NO_SPEECH_MS, stop);
    },
    text: (value) => {
      if (closed || !value) return;
      started = true;
      heard = fixTerms(value);
      onText(heard);
      if (!stopping) wait(SILENCE_MS, stop);
    },
    fail: finish,
    ended: () => (started || stopping) && finish(), // «конец» до начала — хвост прошлой записи
    stop,
    cancel,
  };
}
