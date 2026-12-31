// @ts-check
import { onResume, supabase as client } from "../supabase";

// без ключей (null) сюда не доходят: брони, чат и события — только после входа
const supabase = /** @type {NonNullable<typeof client>} */ (client);

// Чат по брони, «поездка» и события (колокольчик). Права — в базе:
// playbooks/booking-notifications/toolbox/01-booking.sql (RLS + триггеры message_fill / booking_guard).

/** @template X @param {{ data: X, error: unknown }} answer @returns {X} */
function check({ data, error }) {
  if (error) throw error;
  return data;
}

// ── чат ────────────────────────────────────────────────────────
const MSG = "id, body, from_agency, from_guide, created_at, sender_id, reply_to, edited_at, deleted_at, reactions";
// последние 500 (сначала новые, потом переворачиваем — иначе в длинном чате обрезались бы свежие)
/** @param {string} bookingId */
export async function fetchMessages(bookingId) {
  const rows = check(
    await supabase
      .from("booking_messages")
      .select(MSG)
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: false })
      .limit(500)
  );
  return (rows || []).reverse();
}

// кто пишет (турист или агентство) — решает база по аккаунту; replyTo — id сообщения, на которое ответ
// id — с устройства, у повтора тот же
/** @param {string} id @param {string} bookingId @param {string} body @param {string | null} [replyTo] */
export async function sendMessage(id, bookingId, body, replyTo = null) {
  /** @type {import("../db-types").TablesInsert<"booking_messages">} */
  const row = { id, booking_id: bookingId, body };
  if (replyTo) row.reply_to = replyTo;
  const { data, error } = await supabase.from("booking_messages").insert(row).select(MSG).single();
  if (!error) return data;
  // база отказала (23505 — уже есть, чат закрылся…): возможно, первая попытка дошла, а ответ потерялся
  if (error.code) {
    const { data: had } = await supabase.from("booking_messages").select(MSG).eq("id", id).eq("booking_id", bookingId).maybeSingle();
    if (had) return had;
  }
  throw error;
}

// правка, удаление, реакции — только через функции базы (они проверяют автора):
// playbooks/booking-chat/toolbox/01-messenger.sql
/** @param {string} id @param {string} body */
export async function editMessage(id, body) {
  return check(await supabase.rpc("edit_booking_message", { p_id: id, p_body: body }));
}
/** @param {string} id */
export async function deleteMessage(id) {
  return check(await supabase.rpc("delete_booking_message", { p_id: id }));
}
/** @param {string} id @param {string} emoji */
export async function reactMessage(id, emoji) {
  return check(await supabase.rpc("react_booking_message", { p_id: id, p_emoji: emoji }));
}

// когда каждая сторона последний раз открывала чат (галочки «прочитано») и статус брони: отменили — чат закрывается
/** @param {string} bookingId */
export async function fetchReadState(bookingId) {
  return check(await supabase.from("booking_requests").select("status, tourist_read_at, agency_read_at").eq("id", bookingId).maybeSingle());
}

/** @param {string} bookingId */
export async function markChatRead(bookingId) {
  check(await supabase.rpc("mark_chat_read", { p_booking: bookingId }));
}

// Своя тема на каждую подписку: supabase.channel() с той же темой отдаёт уже подписанный канал,
// и .on() на нём бросает исключение (колокольчик на двух вкладках, двойное открытие чата).
/** @param {string} name */
const topic = (name) => `${name}-${Math.random().toString(36).slice(2)}`;

// Новые и изменённые сообщения сразу (Supabase Realtime, видны только разрешённые RLS строки). Возвращает отписку.
// onReady — при каждом подключении, в том числе после обрыва: пропущенное realtime не досылает.
/** @param {string} bookingId @param {(m: import("../types").Message, type: string) => void} onMessage @param {() => void} onReady @returns {() => void} */
export function subscribeMessages(bookingId, onMessage, onReady) {
  if (!supabase) return () => {};
  const ch = supabase
    .channel(topic(`chat-${bookingId}`))
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "booking_messages", filter: `booking_id=eq.${bookingId}` },
      (p) => "id" in p.new && onMessage(/** @type {import("../types").Message} */ (p.new), p.eventType)
    )
    .subscribe((status) => status === "SUBSCRIBED" && onReady());
  return () => supabase.removeChannel(ch);
}

// ── «поездка» туриста: гид и контакты приходят только после подтверждения ──
/** @param {string} bookingId @returns {Promise<import("../types").Trip | null>} */
export async function fetchTrip(bookingId) {
  return /** @type {import("../types").Trip | null} */ (check(await supabase.rpc("my_trip", { p_booking: bookingId })));
}

// ── события (уведомления в приложении) ──────────────────────────
// события туриста и гида; у кабинета агентства свои (to_agency)
export async function fetchEvents(limit = 50) {
  return check(
    await supabase
      .from("booking_events")
      .select("id, booking_id, kind, payload, created_at, read_at, to_agency")
      .is("to_agency", null)
      .order("created_at", { ascending: false })
      .limit(limit)
  );
}

// события одной брони — для системных строк чата (и у туриста, и у агентства)
/** @param {string} bookingId */
export async function fetchBookingEvents(bookingId) {
  return check(await supabase.from("booking_events").select("id, booking_id, kind, created_at").eq("booking_id", bookingId).in("kind", ["confirmed", "cancelled"]));
}

export async function markEventsRead() {
  check(await supabase.rpc("mark_events_read"));
}

// Любое новое событие для этого аккаунта (RLS отдаёт только свои). onEvent() без события — связь вернулась или приложение
// снова открыли: пропущенное realtime не досылает, надо перечитать.
/** @type {Set<() => void>} */
const listeners = new Set();
// перечитать всё, что слушает события: брони, колокольчик, поездку
export const pokeEvents = () => listeners.forEach((fn) => fn());

/** @param {string} key @param {(event?: { [column: string]: unknown }) => void} onEvent @returns {() => void} */
export function subscribeEvents(key, onEvent) {
  if (!supabase) return () => {};
  const poke = () => onEvent();
  listeners.add(poke);
  let joined = false;
  const ch = supabase
    .channel(topic(`events-${key}`))
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "booking_events" }, (p) => onEvent(p.new))
    .subscribe((status) => {
      if (status !== "SUBSCRIBED") return;
      if (joined) onEvent();
      joined = true;
    });
  const stopResume = onResume(() => onEvent());
  return () => {
    listeners.delete(poke);
    stopResume();
    supabase.removeChannel(ch);
  };
}
