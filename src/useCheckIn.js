import { useState } from "react";
import { canCheckIn } from "./place-card";

// «Отметиться» в карточке места: один раз и только рядом с ним. getPosition у сайта и телефона свой.
// note — ключ подсказки, почему не вышло
export function useCheckIn({ place, been, onMark, getPosition }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const checkIn = async () => {
    if (been || busy) return;
    setBusy(true);
    setNote(null);
    const me = await getPosition(8000, 0); // свежее место: человек мог только что подойти
    setBusy(false);
    if (!me) setNote("map.locateError");
    else if (canCheckIn(place, me)) onMark();
    else setNote("map.poi.beenFar");
  };
  return { busy, note, checkIn };
}
