import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { peopleNear } from "./cities";
import { useContent } from "./content-context";
import { NEARBY_KEY, NEARBY_POLL_MS, NEARBY_SEND_MS, fetchNearby, shareNearby, stopNearby } from "./nearby-api";

// включено ли — на этом устройстве, до выключения (в телефоне localStorage — expo-sqlite)
const KEY = NEARBY_KEY;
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
// people — все видимые (кому можно писать в чат), here — только рядом с выбранным городом: метки и счётчик.
// live — false: карту не видно, место не шлём и других не спрашиваем (телефон держит вкладку карты живой).
export function useNearby(userId, pos, live = true) {
  const { config, city } = useContent();
  const { nearbyOn } = config; // выключатель с сервера (app_config)
  const [on, setOn] = useState(readOn);
  const [people, setPeople] = useState([]);
  const [error, setError] = useState(false);
  const posRef = useRef(pos);
  const sending = useRef(null);
  useEffect(() => {
    posRef.current = pos;
  });
  // вышли из аккаунта (в том числе сессия протухла) — выключаем: согласие было того, кто входил
  const prevUser = useRef(userId);
  useEffect(() => {
    if (prevUser.current && !userId) {
      writeOn(false);
      setOn(false);
    }
    prevUser.current = userId;
  }, [userId]);
  const active = on && !!userId && nearbyOn;
  const running = active && live;
  const hasPos = !!pos;

  // своё место: сразу, как появилась точка, и дальше раз в 30 с
  useEffect(() => {
    if (!running || !hasPos) return;
    const send = () => {
      const p = posRef.current;
      if (p) sending.current = shareNearby(p[1], p[0]).then(() => setError(false), () => setError(true));
    };
    send();
    const id = setInterval(send, NEARBY_SEND_MS);
    return () => clearInterval(id);
  }, [running, hasPos]);

  // другие туристы
  useEffect(() => {
    if (!running) return;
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
  }, [running, userId]);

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
    // точка, которая ещё летела, легла после удаления — убираем и её (если за это время не включили снова)
    sending.current?.then(() => !readOn() && stopNearby()).catch(() => {});
  }, []);

  const here = useMemo(() => (active ? peopleNear(people, city) : []), [active, people, city]);
  return { on: active, people: active ? people : [], here, error, start, stop };
}
