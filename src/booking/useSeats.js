import { useCallback, useEffect, useState } from "react";
import { fetchTourDays } from "../api.js";
import { startTimes } from "../start-times.js";

// Занятые дни туров с кабинетом: { id тура: ответ tour_days }. Не пришли (нет сети) — все дни открыты: заявку ещё раз проверит база.
export function useSeats(tours) {
  const [seats, setSeats] = useState({});
  const [tick, setTick] = useState(0);
  const ask = JSON.stringify(tours.filter((x) => x?.agencyId).map((x) => [x.id, startTimes(x)]));
  useEffect(() => {
    let off = false;
    JSON.parse(ask).forEach(([id, times]) =>
      fetchTourDays(id, times).then(
        (days) => !off && setSeats((s) => ({ ...s, [id]: days })),
        (err) => console.warn("Занятые дни не загрузились", err)
      )
    );
    return () => {
      off = true;
    };
  }, [ask, tick]);
  const reload = useCallback(() => setTick((x) => x + 1), []);
  return [seats, reload];
}
