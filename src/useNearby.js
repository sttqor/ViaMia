import { useCallback, useEffect, useRef, useState } from "react";
import { NEARBY_POLL_MS, NEARBY_SEND_MS, fetchNearby, shareNearby, stopNearby } from "./nearby-api";

// включено ли — на этом устройстве, до выключения (в телефоне localStorage — expo-sqlite)
const KEY = "osh-nearby-on";
const readOn = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};
const writeOn = (v) => {
  try {
    if (v) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    /* нет хранилища — просто не запомним */
  }
};

// «Туристы рядом» для карты (сайт и телефон), как друзья в 2ГИС: включил — виден, пока не выключишь.
// pos — [lng, lat] своей геолокации или null. Пока карта открыта — место раз в 30 с, другие раз в 20 с.
// Закрыл приложение — база сама убирает метку через 15 мин без обновлений.
export function useNearby(userId, pos) {
  const [on, setOn] = useState(readOn);
  const [people, setPeople] = useState([]);
  const [error, setError] = useState(false);
  const posRef = useRef(pos);
  useEffect(() => {
    posRef.current = pos;
  });
  const active = on && !!userId;
  const hasPos = !!pos;

  // своё место: сразу, как появилась точка, и дальше раз в 30 с
  useEffect(() => {
    if (!active || !hasPos) return;
    const send = () => {
      const p = posRef.current;
      if (p) shareNearby(p[1], p[0]).then(() => setError(false), () => setError(true));
    };
    send();
    const id = setInterval(send, NEARBY_SEND_MS);
    return () => clearInterval(id);
  }, [active, hasPos]);

  // другие туристы
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const pull = () =>
      fetchNearby(userId).then(
        (list) => alive && setPeople(list),
        () => alive && setError(true),
      );
    pull();
    const id = setInterval(pull, NEARBY_POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [active, userId]);

  const start = useCallback(() => {
    writeOn(true);
    setError(false);
    setOn(true);
  }, []);

  const stop = useCallback(() => {
    writeOn(false);
    setOn(false);
    setPeople([]);
    stopNearby().catch(() => {});
  }, []);

  return { on: active, people: active ? people : [], error, start, stop };
}
