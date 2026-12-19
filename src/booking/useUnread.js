import { useEffect, useState } from "react";
import { fetchTrip } from "./booking-api";

// сколько новых сообщений от агентства в чате брони (кнопка в билете, сайт и телефон); нет сети — 0
export function useUnread(bookingId) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!bookingId) return undefined;
    let off = false;
    fetchTrip(bookingId)
      .then((trip) => !off && setN(trip?.unread || 0))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [bookingId]);
  return bookingId ? n : 0;
}
