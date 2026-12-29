import { test } from "node:test";
import assert from "node:assert/strict";
import { draft, feed, isMine, markFailed, mergeHistory, myReaction, patch, systemNotes, tickOf, toggleReaction, upsert } from "./booking/chat-state.js";

const msg = (id, at, extra = {}) => ({ id, body: id, created_at: at, from_agency: false, sender_id: "u1", reactions: {}, ...extra });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test("черновик заменяется ответом сервера по своему id", () => {
  const d = draft({ body: "привет", userId: "u1", fromAgency: false });
  assert.match(d.id, UUID);
  let l = upsert([msg("a", "2026-01-01T10:00:00Z")], d);
  assert.equal(tickOf(l[1], "tourist", null), "sending");
  l = upsert(l, msg(d.id, "2026-01-01T10:05:00Z", { body: "привет" }));
  assert.deepEqual(l.map((x) => x.id), ["a", d.id]);
  assert.equal(tickOf(l[1], "tourist", null), "sent");
});

test("ответ потерялся, но сообщение дошло: не «не ушло» и не дубль", () => {
  const d = draft({ body: "x", userId: "u1" });
  const row = msg(d.id, "2026-01-01T10:00:00Z", { body: "x" });
  // realtime раньше обрыва
  assert.equal(tickOf(markFailed(upsert(upsert([], d), row), d.id)[0], "tourist", null), "sent");
  // обрыв раньше: повтор или история с тем же id снимают ошибку
  const failed = markFailed(upsert([], d), d.id);
  assert.equal(tickOf(failed[0], "tourist", null), "failed");
  const healed = mergeHistory(failed, [row]);
  assert.equal(healed.length, 1);
  assert.equal(tickOf(healed[0], "tourist", null), "sent");
});

test("два одинаковых текста — два сообщения", () => {
  const [a, b] = [draft({ body: "ок", userId: "u1" }), draft({ body: "ок", userId: "u1" })];
  const l = upsert(upsert(upsert([], a), b), msg(b.id, "2026-01-01T10:00:00Z", { body: "ок" }));
  assert.deepEqual(l.map((x) => Boolean(x.tmp)), [true, false]);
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

test("системные строки встают по времени", () => {
  const notes = systemNotes({ id: "b", createdAt: "2026-01-01T08:00:00Z", status: "confirmed" }, [{ booking_id: "b", kind: "confirmed", created_at: "2026-01-01T12:00:00Z" }]);
  const f = feed([msg("a", "2026-01-01T10:00:00Z")], notes);
  assert.deepEqual(f.map((x) => x.id), ["sys-new", "a", "sys-ok"]);
});

test("после обрыва: пропущенные добавлены, правки обновлены, неотправленное и черновик на месте", () => {
  const sending = { ...draft({ body: "ушло, ответа нет", userId: "u1" }), created_at: "2026-01-01T10:02:00Z" };
  const failed = { ...draft({ body: "не ушло", userId: "u1" }), created_at: "2026-01-01T10:03:00Z", failed: true };
  const screen = [msg("a", "2026-01-01T10:00:00Z"), sending, failed];
  const server = [
    msg("a", "2026-01-01T10:00:00Z", { body: "исправлено" }),
    msg("missed", "2026-01-01T10:01:00Z", { sender_id: "u2", from_agency: true }),
    msg(sending.id, "2026-01-01T10:02:01Z", { body: "ушло, ответа нет" }),
  ];
  const l = mergeHistory(screen, server);
  assert.deepEqual(l.map((x) => x.id), ["a", "missed", sending.id, failed.id]);
  assert.equal(l[0].body, "исправлено");
  assert.deepEqual(mergeHistory(null, server), server);
});
