import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../auth-context";
import { deleteMessage, editMessage, fetchEvents, fetchMessages, fetchReadState, markChatRead, reactMessage, sendMessage, subscribeMessages } from "./booking-api";
import { draft, feed, isMine, patch, systemNotes, toggleReaction, upsert } from "./chat-state";

const READ_POLL_MS = 20000; // галочки: прочитала ли другая сторона (booking_requests не в realtime)

// Чат по брони (сайт и телефон): история, realtime, отправка/правка/удаление/реакции сразу на экране,
// откат при ошибке. side: "tourist" | "agency". booking — для системных строк (необязательно).
export function useBookingChat({ bookingId, side, booking = null }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [list, setList] = useState(null);
  const [error, setError] = useState(false);
  const [readState, setReadState] = useState(null);
  const [events, setEvents] = useState([]);
  const listRef = useRef(null);
  useEffect(() => {
    listRef.current = list;
  }, [list]);

  useEffect(() => {
    if (!bookingId) return;
    let off = false;
    const early = []; // пришли по realtime раньше, чем загрузилась история
    const read = () => markChatRead(bookingId).catch(() => {});
    const pullRead = () => fetchReadState(bookingId).then((r) => !off && setReadState(r), () => {});
    // другая бронь — начать с чистого листа
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setList(null);
    setError(false);
    fetchMessages(bookingId)
      .then((d) => {
        if (off) return;
        setList(early.reduce((l, m) => upsert(l, m), d));
        read();
      })
      .catch(() => !off && setError(true));
    fetchEvents(50).then((e) => !off && setEvents(e.filter((x) => x.booking_id === bookingId)), () => {});
    pullRead();
    const unsub = subscribeMessages(bookingId, (m) => {
      setList((l) => {
        if (!l) {
          early.push(m);
          return l;
        }
        return upsert(l, m);
      });
      read();
      pullRead();
    });
    const poll = setInterval(pullRead, READ_POLL_MS);
    return () => {
      off = true;
      unsub();
      clearInterval(poll);
    };
  }, [bookingId]);

  const send = useCallback(
    async (text, replyTo = null) => {
      const body = text.trim();
      if (!body) return;
      const d = draft({ body, replyTo, userId, fromAgency: side === "agency" });
      setList((l) => upsert(l, d));
      try {
        const m = await sendMessage(bookingId, body, replyTo);
        setList((l) => upsert(l, m, d.id));
      } catch (err) {
        console.warn("Сообщение не ушло", err);
        setList((l) => patch(l, d.id, { failed: true }));
      }
    },
    [bookingId, userId, side]
  );

  // повторить неотправленное
  const retry = useCallback(
    (m) => {
      setList((l) => (l || []).filter((x) => x.id !== m.id));
      send(m.body, m.reply_to);
    },
    [send]
  );

  // правка/удаление/реакция: сразу на экране, при ошибке — вернуть как было
  const optimistic = useCallback(async (id, fields, call) => {
    const before = (listRef.current || []).find((x) => x.id === id);
    if (!before) return false;
    setList((l) => patch(l, id, fields));
    try {
      const m = await call();
      if (m?.id) setList((l) => upsert(l, m));
      return true;
    } catch (err) {
      console.warn("Не получилось", err);
      setList((l) => patch(l, id, before));
      return false;
    }
  }, []);

  const edit = useCallback((id, text) => {
    const body = text.trim();
    if (!body) return Promise.resolve(false);
    return optimistic(id, { body, edited_at: new Date().toISOString() }, () => editMessage(id, body));
  }, [optimistic]);

  const remove = useCallback((id) => optimistic(id, { deleted_at: new Date().toISOString(), reactions: {} }, () => deleteMessage(id)), [optimistic]);

  const react = useCallback(
    (id, emoji) => {
      const m = (listRef.current || []).find((x) => x.id === id);
      if (!m || !userId) return Promise.resolve(false);
      return optimistic(id, { reactions: toggleReaction(m.reactions, emoji, userId) }, () => reactMessage(id, emoji));
    },
    [optimistic, userId]
  );

  const items = useMemo(() => (list ? feed(list, systemNotes(booking, events)) : null), [list, booking, events]);
  const byId = useMemo(() => new Map((list || []).map((m) => [m.id, m])), [list]);
  const mine = useCallback((m) => isMine(m, side), [side]);

  return { items, list, byId, error, readState, userId, mine, send, retry, edit, remove, react };
}
