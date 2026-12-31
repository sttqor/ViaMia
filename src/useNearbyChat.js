import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { uuid } from "./uuid";
import { maskBad } from "./clean-text";
import { blockNearby, fetchMyBlocks, fetchNearbyMessages, sendNearbyMessage, subscribeNearbyMessages, unblockAllNearby } from "./nearby-api";

// когда какой разговор читали последний раз — на этом устройстве
const KEY = "osh-near-read";
const readSeen = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
};
const REFRESH_MS = 60000; // запасной опрос, если Realtime отвалился

// Чат «туристов рядом» (сайт и телефон): разговоры, непрочитанные, отправка, блокировка.
// active — человек включил «рядом» и вошёл; без этого писать нельзя (так решает база).
export function useNearbyChat(userId, active) {
  const [msgs, setMsgs] = useState([]);
  const [seen, setSeen] = useState(readSeen);
  const [blocked, setBlocked] = useState([]);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const add = (m) => setMsgs((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]));
    const pull = () => fetchNearbyMessages().then((d) => alive && setMsgs(d), () => {});
    pull();
    fetchMyBlocks().then((b) => alive && setBlocked(b), () => {});
    const unsub = subscribeNearbyMessages(add);
    const id = setInterval(pull, REFRESH_MS);
    return () => {
      alive = false;
      unsub();
      clearInterval(id);
    };
  }, [active, userId]);

  // разговоры: по собеседнику, свежие сверху
  const threads = useMemo(() => {
    const by = new Map();
    for (const m of msgs) {
      const mine = m.from_id === userId;
      const peer = mine ? m.to_id : m.from_id;
      if (blocked.includes(peer)) continue;
      const t = by.get(peer) || { peer, name: null, avatar: null, msgs: [], unread: 0 };
      t.name = maskBad(mine ? m.to_name : m.from_name) || t.name;
      t.avatar = (mine ? m.to_avatar : m.from_avatar) || t.avatar;
      t.msgs.push({ ...m, body: maskBad(m.body) });
      if (!mine && m.created_at > (seen[peer] || "")) t.unread += 1;
      by.set(peer, t);
    }
    return [...by.values()].sort((a, b) => (a.msgs.at(-1).created_at < b.msgs.at(-1).created_at ? 1 : -1));
  }, [msgs, userId, seen, blocked]);

  const unread = threads.reduce((s, t) => s + t.unread, 0);

  const markRead = useCallback((peer) => {
    setSeen((s) => {
      const next = { ...s, [peer]: new Date().toISOString() };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* нет хранилища — просто не запомним */
      }
      return next;
    });
  }, []);

  // не ушло — текст остаётся в поле; тот же текст тому же человеку ещё раз — тот же id, дубля не будет
  const pending = useRef(null);
  const send = useCallback(async (peer, body) => {
    const p = pending.current;
    const id = p?.peer === peer && p.body === body ? p.id : uuid();
    pending.current = { id, peer, body };
    const m = await sendNearbyMessage(id, peer, body);
    pending.current = null;
    setMsgs((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]));
  }, []);

  const block = useCallback(async (peer) => {
    await blockNearby(peer);
    setBlocked((b) => [...b, peer]);
  }, []);

  const unblockAll = useCallback(async () => {
    await unblockAllNearby();
    setBlocked([]);
  }, []);

  return { threads: active ? threads : [], unread: active ? unread : 0, blockedCount: blocked.length, markRead, send, block, unblockAll };
}
