import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../auth-context";
import { requireSession } from "../api";
import { fetchTrip, subscribeEvents } from "./booking-api";
import { freshStatus } from "./chat-state";

const TRIES = 1;
const RETRY_MS = 5000;
const SLOW_RETRY_MS = 30000; // открыли без сети: канал ещё не подключался и о появлении связи не скажет

// «Поездка» для билета (сайт и телефон): встреча, гид, контакты, непрочитанные. Перечитывается, когда изменилась бронь,
// пришло событие, вернулись в приложение или на экран (active), появилась связь.
// Сохранённая копия — booking.trip (кладёт fetchMyBookings): живёт в самой брони и стирается вместе с ней при выходе.
export function useTrip(booking, active = true) {
  const { user } = useAuth();
  const uid = user?.id;
  const id = uid && booking?.id;
  const [got, setGot] = useState({ id: null, trip: null, fails: 0 });
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    if (!id || !active) return undefined;
    let off = false;
    let timer = null;
    let call = 0;
    let fails = turn ? TRIES : 0; // нажали «повторить» — об ошибке сказать сразу
    const load = () => {
      clearTimeout(timer);
      const mine = ++call;
      const stale = () => off || mine !== call;
      requireSession(uid)
        .then(() => fetchTrip(id))
        .then(
          (trip) => {
            if (stale()) return;
            fails = 0;
            setGot({ id, trip, fails });
          },
          () => {
            if (stale()) return;
            fails += 1;
            setGot((g) => ({ id, trip: g.id === id ? g.trip : null, fails }));
            timer = setTimeout(load, fails > TRIES ? SLOW_RETRY_MS : RETRY_MS);
          }
        );
    };
    load();
    const unsub = subscribeEvents(`trip-${id}`, load);
    return () => {
      off = true;
      clearTimeout(timer);
      unsub();
    };
  }, [id, uid, active, booking?.status, booking?.updatedAt, turn]);

  const reload = useCallback(() => {
    setGot((g) => ({ ...g, fails: 0 }));
    setTurn((n) => n + 1);
  }, []);

  const mine = id && got.id === id ? got : null;
  const live = ["confirmed", "done"].includes(booking?.status); // у отменённой брони гида и телефонов быть не должно
  const trip = mine?.trip || (live && booking.trip) || null;
  // бронь перечиталась, а поездка нет — время и заметка свежее в брони
  const fromTrip = trip && !(booking?.updatedAt > trip.updated_at);
  const fails = mine?.fails || 0;
  return {
    trip,
    status: freshStatus(trip?.status, booking?.status),
    meetAt: fromTrip ? trip.meet_at : booking?.meetAt,
    note: fromTrip ? trip.note : booking?.note,
    unread: mine?.trip?.unread || 0, // из сохранённого не берём: уже могли прочитать
    saved: Boolean(trip) && fails > 0,
    failed: !trip && live && fails > TRIES,
    reload,
  };
}
