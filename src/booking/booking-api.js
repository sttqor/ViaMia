import { onResume, supabase } from "../supabase";

// Чат по брони, «поездка» и события (колокольчик). Права — в базе:
// playbooks/booking-notifications/toolbox/01-booking.sql (RLS + триггеры message_fill / booking_guard).

function check({ data, error }) {
  if (error) throw error;
  return data;
}

// ── чат ────────────────────────────────────────────────────────
const MSG = "id, body, from_agency, from_guide, created_at, sender_id, reply_to, edited_at, deleted_at, reactions";
// последние 500 (сначала новые, потом переворачиваем — иначе в длинном чате обрезались бы свежие)
export async function fetchMessages(bookingId) {
  const rows = check(
    await supabase
      .from("booking_messages")
      .select(MSG)
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: false })
      .limit(500)
  );
  return rows.reverse();
}

// кто пишет (турист или агентство) — решает база по аккаунту; replyTo — id сообщения, на которое ответ
// id — с устройства, у повтора тот же
export async function sendMessage(id, bookingId, body, replyTo = null) {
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
export async function editMessage(id, body) {
  return check(await supabase.rpc("edit_booking_message", { p_id: id, p_body: body }));
}
export async function deleteMessage(id) {
  return check(await supabase.rpc("delete_booking_message", { p_id: id }));
}
export async function reactMessage(id, emoji) {
  return check(await supabase.rpc("react_booking_message", { p_id: id, p_emoji: emoji }));
}

// когда каждая сторона последний раз открывала чат (галочки «прочитано»)
export async function fetchReadState(bookingId) {
  const rows = check(await supabase.rpc("chat_read_state", { p_booking: bookingId }));
  return rows?.[0] || null;
}

export async function markChatRead(bookingId) {
  check(await supabase.rpc("mark_chat_read", { p_booking: bookingId }));
}

// Своя тема на каждую подписку: supabase.channel() с той же темой отдаёт уже подписанный канал,
// и .on() на нём бросает исключение (колокольчик на двух вкладках, двойное открытие чата).
const topic = (name) => `${name}-${Math.random().toString(36).slice(2)}`;

// Новые и изменённые сообщения сразу (Supabase Realtime, видны только разрешённые RLS строки). Возвращает отписку.
// onReady — при каждом подключении, в том числе после обрыва: пропущенное realtime не досылает.
export function subscribeMessages(bookingId, onMessage, onReady) {
  if (!supabase) return () => {};
  const ch = supabase
    .channel(topic(`chat-${bookingId}`))
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "booking_messages", filter: `booking_id=eq.${bookingId}` },
      (p) => p.new?.id && onMessage(p.new, p.eventType)
    )
    .subscribe((status) => status === "SUBSCRIBED" && onReady());
  return () => supabase.removeChannel(ch);
}

// ── «поездка» туриста: гид и контакты приходят только после подтверждения ──
export async function fetchTrip(bookingId) {
  return check(await supabase.rpc("my_trip", { p_booking: bookingId }));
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
export async function fetchBookingEvents(bookingId) {
  return check(await supabase.from("booking_events").select("id, booking_id, kind, created_at").eq("booking_id", bookingId).in("kind", ["confirmed", "cancelled"]));
}

export async function markEventsRead() {
  check(await supabase.rpc("mark_events_read"));
}

// Любое новое событие для этого аккаунта (RLS отдаёт только свои). onEvent() без события — связь вернулась или приложение
// снова открыли: пропущенное realtime не досылает, надо перечитать.
export function subscribeEvents(key, onEvent) {
  if (!supabase) return () => {};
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
    stopResume();
    supabase.removeChannel(ch);
  };
}
