// Чистые функции чата по брони (сайт и телефон): мгновенные правки списка до ответа сервера,
// слияние с realtime, реакции, галочки, системные строки. Тесты — src/chat-state.test.mjs.

export const REACTIONS = ["👍", "❤️", "🔥", "🙏", "👌"];
export const QUICK = ["chat.qMeet", "chat.qConfirm", "chat.qPay"]; // подсказки в пустом чате
export const EMOJI = ["😊", "🙂", "😂", "😍", "🤔", "😅", "👍", "🙏", "👌", "❤️", "🔥", "🎉", "⛰️", "🚗", "📍", "⏰", "💵", "✅"];

const byTime = (a, b) => String(a.created_at).localeCompare(String(b.created_at));

let seq = 0;
// черновик своего сообщения — виден сразу, пока сервер не ответил
export function draft({ body, replyTo = null, userId, fromAgency }) {
  seq += 1;
  return {
    id: `tmp-${Date.now()}-${seq}`,
    tmp: true,
    body,
    reply_to: replyTo,
    sender_id: userId,
    from_agency: Boolean(fromAgency),
    from_guide: false,
    created_at: new Date().toISOString(),
    edited_at: null,
    deleted_at: null,
    reactions: {},
  };
}

// строка с сервера (ответ на отправку, realtime, правка): заменить по id или занять место своего черновика
export function upsert(list, m, tmpId = null) {
  const l = list || [];
  if (l.some((x) => x.id === m.id)) return l.filter((x) => x.id !== tmpId).map((x) => (x.id === m.id ? { ...x, ...m } : x));
  const slot = tmpId ? l.findIndex((x) => x.id === tmpId) : l.findIndex((x) => x.tmp && !x.failed && x.sender_id === m.sender_id && x.body === m.body);
  if (slot >= 0) return l.map((x, i) => (i === slot ? m : x));
  return [...l, m].sort(byTime);
}

// история с сервера поверх экрана: добавляет пропущенное, черновики и неотправленные остаются
export const mergeHistory = (list, rows) => (list?.length ? rows.reduce((l, m) => upsert(l, m), list) : rows);

export const patch = (list, id, fields) => (list || []).map((x) => (x.id === id ? { ...x, ...fields } : x));

// как react_booking_message в базе: одна реакция на человека, та же ещё раз — снять
export function toggleReaction(reactions, emoji, userId) {
  const had = (reactions?.[emoji] || []).includes(userId);
  const out = {};
  for (const [k, ids] of Object.entries(reactions || {})) {
    const left = ids.filter((u) => u !== userId);
    if (left.length) out[k] = left;
  }
  if (!had) out[emoji] = [...(out[emoji] || []), userId];
  return out;
}

export const myReaction = (reactions, userId) => Object.keys(reactions || {}).find((k) => reactions[k].includes(userId)) || null;

// своё ли сообщение: агентство и гид пишут справа в кабинете, турист — в билете
export const isMine = (m, side) => (side === "agency" ? m.from_agency : !m.from_agency);

// галочки своего: часики — ещё летит, ✗ — не ушло, одна — дошло, две — другая сторона открыла чат позже
export function tickOf(m, side, readState) {
  if (m.failed) return "failed";
  if (m.tmp) return "sending";
  const seen = side === "agency" ? readState?.tourist_read_at : readState?.agency_read_at;
  return seen && String(seen) >= String(m.created_at) ? "read" : "sent";
}

// системные строки по центру: заявка, подтверждение, отмена — по времени вперемешку с сообщениями
export function systemNotes(booking, events = []) {
  const out = [];
  if (booking?.createdAt) out.push({ id: "sys-new", system: "chat.sysSent", created_at: booking.createdAt });
  const ev = (kind) => events.find((e) => e.kind === kind && e.booking_id === booking?.id);
  const ok = ev("confirmed");
  if (ok) out.push({ id: "sys-ok", system: "chat.sysConfirmed", created_at: ok.created_at });
  else if (booking?.status === "confirmed" && booking?.updatedAt) out.push({ id: "sys-ok", system: "chat.sysConfirmed", created_at: booking.updatedAt });
  const off = ev("cancelled");
  if (off) out.push({ id: "sys-off", system: "chat.sysCancelled", created_at: off.created_at });
  return out;
}

export function feed(list, notes) {
  return [...(list || []), ...(notes || [])].sort(byTime);
}

// сколько новых от другой стороны после того, как я последний раз открывал чат
export function unreadCount(list, side, myReadAt) {
  return (list || []).filter((m) => !isMine(m, side) && !m.deleted_at && (!myReadAt || String(m.created_at) > String(myReadAt))).length;
}
