import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../auth-context";
import { deleteMessage, editMessage, fetchBookingEvents, fetchMessages, fetchReadState, markChatRead, reactMessage, sendMessage, subscribeMessages } from "./booking-api";
import { draft, feed, freshStatus, isMine, markFailed, mergeHistory, patch, systemNotes, toggleReaction, upsert } from "./chat-state";

const READ_POLL_MS = 20000; // галочки и статус брони (booking_requests не в realtime)

// Чат по брони (сайт и телефон): история, realtime, отправка/правка/удаление/реакции сразу на экране,
// откат при ошибке. side: "tourist" | "agency". booking — для системных строк (необязательно).
// visible — чат на экране (вкладка или приложение не свёрнуты).
export function useBookingChat({ bookingId, side, booking = null, visible = true }) {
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

  const current = useRef(bookingId); // ответ по прошлой брони не должен попасть в новую
  const seen = useRef(visible);
  useEffect(() => {
    current.current = bookingId;
    seen.current = visible;
  }, [bookingId, visible]);

  const pullRead = useCallback(
    () => fetchReadState(bookingId).then((r) => r && current.current === bookingId && setReadState(r), () => {}),
    [bookingId]
  );

  // «прочитано» — только пока чат на экране
  const read = useCallback(() => {
    if (seen.current) markChatRead(bookingId).catch(() => {});
  }, [bookingId]);

  const reload = useCallback(async () => {
    if (!bookingId) return;
    pullRead();
    try {
      const rows = await fetchMessages(bookingId);
      if (current.current !== bookingId) return;
      setList((l) => mergeHistory(l, rows));
      setError(false);
      read();
    } catch {
      if (current.current === bookingId) setError(true);
    }
  }, [bookingId, read, pullRead]);

  useEffect(() => {
    if (!bookingId) return;
    let off = false;
    // другая бронь — начать с чистого листа
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setList(null);
    setError(false);
    setReadState(null);
    fetchBookingEvents(bookingId).then((e) => !off && setEvents(e), () => {});
    const unsub = subscribeMessages(
      bookingId,
      (m) => {
        setList((l) => upsert(l, m));
        read();
        pullRead();
      },
      reload
    );
    const poll = setInterval(pullRead, READ_POLL_MS);
    return () => {
      off = true;
      unsub();
      clearInterval(poll);
    };
  }, [bookingId, read, reload, pullRead]);

  // открыли чат или вернулись в приложение — забрать то, что пришло, пока экран спал
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (visible) reload();
  }, [visible, reload]);

  const deliver = useCallback(
    async (d) => {
      try {
        const m = await sendMessage(d.id, bookingId, d.body, d.reply_to);
        if (current.current === bookingId) setList((l) => upsert(l, m));
      } catch (err) {
        console.warn("Сообщение не ушло", err);
        setList((l) => markFailed(l, d.id));
      }
    },
    [bookingId]
  );

  const send = useCallback(
    (text, replyTo = null) => {
      const body = text.trim();
      if (!body) return;
      const d = draft({ body, replyTo, userId, fromAgency: side === "agency" });
      setList((l) => upsert(l, d));
      deliver(d);
    },
    [deliver, userId, side]
  );

  // повторить неотправленное — с тем же id: если первая попытка дошла, второго сообщения не будет
  const retry = useCallback(
    (m) => {
      setList((l) => patch(l, m.id, { failed: false }));
      deliver(m);
    },
    [deliver]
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

  const status = freshStatus(readState?.status, booking?.status);

  return { status, items, list, byId, error, reload, readState, userId, mine, send, retry, edit, remove, react };
}
