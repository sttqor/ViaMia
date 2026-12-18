import { useEffect, useState } from "react";
import { fetchMessages, fetchReadState } from "./booking-api";
import { unreadCount } from "./chat-state";

// сколько новых сообщений от агентства в чате брони (для кнопки в билете); нет сети — 0
export function useUnread(bookingId, side = "tourist") {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!bookingId) return undefined;
    let off = false;
    Promise.all([fetchMessages(bookingId), fetchReadState(bookingId)])
      .then(([list, rs]) => !off && setN(unreadCount(list, side, side === "agency" ? rs?.agency_read_at : rs?.tourist_read_at)))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [bookingId, side]);
  return bookingId ? n : 0;
}
