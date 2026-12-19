import { test } from "node:test";
import assert from "node:assert/strict";
import { draft, feed, isMine, mergeHistory, myReaction, patch, systemNotes, tickOf, toggleReaction, unreadCount, upsert } from "./booking/chat-state.js";

const msg = (id, at, extra = {}) => ({ id, body: id, created_at: at, from_agency: false, sender_id: "u1", reactions: {}, ...extra });

test("черновик заменяется ответом сервера, порядок по времени", () => {
  const d = draft({ body: "привет", userId: "u1", fromAgency: false });
  let l = upsert([msg("a", "2026-01-01T10:00:00Z")], d);
  assert.equal(l.length, 2);
  l = upsert(l, msg("srv", "2026-01-01T10:05:00Z", { body: "привет" }), d.id);
  assert.deepEqual(l.map((x) => x.id), ["a", "srv"]);
});

test("realtime пришёл раньше ответа — черновик не задваивается", () => {
  const d = draft({ body: "x", userId: "u1" });
  let l = upsert([], d);
  l = upsert(l, msg("srv", "2026-01-01T10:00:00Z", { body: "x" })); // realtime, без tmpId — занял черновик
  assert.deepEqual(l.map((x) => x.id), ["srv"]);
  l = upsert(l, msg("srv", "2026-01-01T10:00:00Z", { body: "x" }), d.id); // ответ на insert
  assert.deepEqual(l.map((x) => x.id), ["srv"]);
});

test("правка по realtime обновляет строку", () => {
  const l = upsert([msg("a", "t1")], { ...msg("a", "t1"), body: "new", edited_at: "t2" });
  assert.equal(l[0].body, "new");
  assert.equal(patch(l, "a", { body: "z" })[0].body, "z");
});

test("реакция: одна на человека, повтор снимает", () => {
  let r = toggleReaction({}, "👍", "u1");
  assert.deepEqual(r, { "👍": ["u1"] });
  r = toggleReaction({ ...r, "❤️": ["u2"] }, "❤️", "u1");
  assert.deepEqual(r, { "❤️": ["u2", "u1"] });
  assert.equal(myReaction(r, "u1"), "❤️");
  assert.deepEqual(toggleReaction(r, "❤️", "u1"), { "❤️": ["u2"] });
});

test("галочки и чьё сообщение", () => {
  const m = msg("a", "2026-01-01T10:00:00Z");
  assert.equal(isMine(m, "tourist"), true);
  assert.equal(isMine(m, "agency"), false);
  assert.equal(tickOf(m, "tourist", { agency_read_at: "2026-01-01T09:00:00Z" }), "sent");
  assert.equal(tickOf(m, "tourist", { agency_read_at: "2026-01-01T11:00:00Z" }), "read");
  assert.equal(tickOf({ ...m, tmp: true }, "tourist", null), "sending");
  assert.equal(tickOf({ ...m, failed: true }, "tourist", null), "failed");
});

test("системные строки встают по времени, непрочитанные считаются", () => {
  const notes = systemNotes({ id: "b", createdAt: "2026-01-01T08:00:00Z", status: "confirmed" }, [{ booking_id: "b", kind: "confirmed", created_at: "2026-01-01T12:00:00Z" }]);
  const f = feed([msg("a", "2026-01-01T10:00:00Z")], notes);
  assert.deepEqual(f.map((x) => x.id), ["sys-new", "a", "sys-ok"]);
  const agencyMsgs = [msg("x", "2026-01-01T10:00:00Z", { from_agency: true }), msg("y", "2026-01-01T12:00:00Z", { from_agency: true })];
  assert.equal(unreadCount(agencyMsgs, "tourist", "2026-01-01T11:00:00Z"), 1);
  assert.equal(unreadCount(agencyMsgs, "tourist", null), 2);
});

test("после обрыва: пропущенные добавлены, правки обновлены, неотправленное и черновик на месте", () => {
  const sending = { ...draft({ body: "ушло, ответа нет", userId: "u1" }), created_at: "2026-01-01T10:02:00Z" };
  const failed = { ...draft({ body: "не ушло", userId: "u1" }), created_at: "2026-01-01T10:03:00Z", failed: true };
  const screen = [msg("a", "2026-01-01T10:00:00Z"), sending, failed];
  const server = [
    msg("a", "2026-01-01T10:00:00Z", { body: "исправлено" }),
    msg("missed", "2026-01-01T10:01:00Z", { sender_id: "u2", from_agency: true }),
    msg("srv", "2026-01-01T10:02:01Z", { body: "ушло, ответа нет" }),
  ];
  const l = mergeHistory(screen, server);
  assert.deepEqual(l.map((x) => x.id), ["a", "missed", "srv", failed.id]);
  assert.equal(l[0].body, "исправлено");
  assert.deepEqual(mergeHistory(null, server), server);
});
