import { supabase } from "./supabase";

// включено ли «рядом» — флаг на устройстве (useNearby), сбрасывается при выходе (AuthProvider)
export const NEARBY_KEY = "osh-nearby-on";

// «Туристы рядом» (таблица nearby_presence, playbooks/nearby/toolbox/01-nearby.sql). Общий для сайта и телефона.
// База сама округляет место до ~100 м, берёт имя и фото из профиля и убирает метку через 15 мин без обновлений.
// Других видно, только пока виден ты сам.
export const NEARBY_POLL_MS = 20000;
export const NEARBY_SEND_MS = 30000;

export async function shareNearby(lat, lng) {
  if (!supabase) throw new Error("offline");
  const { error } = await supabase.from("nearby_presence").upsert({ lat, lng, until: new Date().toISOString() });
  if (error) throw error;
}

export async function stopNearby() {
  if (!supabase) return;
  const { data } = await supabase.auth.getUser();
  if (data?.user) await supabase.from("nearby_presence").delete().eq("user_id", data.user.id);
}

// все видимые сейчас, кроме себя
export async function fetchNearby(myId) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("nearby_presence")
    .select("user_id, name, avatar_url, lat, lng, until")
    .gt("until", new Date().toISOString())
    .neq("user_id", myId)
    .limit(200);
  if (error) throw error;
  return data;
}

// ── чат «туристов рядом» (playbooks/nearby/toolbox/02-nearby-chat.sql): сообщения живут сутки ──
const MSG = "id, from_id, to_id, from_name, from_avatar, to_name, to_avatar, body, created_at";

export async function fetchNearbyMessages() {
  if (!supabase) return [];
  const { data, error } = await supabase.from("nearby_messages").select(MSG).order("created_at", { ascending: false }).limit(500);
  if (error) throw error;
  return data.reverse(); // последние 500 по порядку
}

// id — с устройства, у повтора тот же (как sendMessage в booking/booking-api.js)
export async function sendNearbyMessage(id, toId, body) {
  if (!supabase) throw new Error("offline");
  const { data, error } = await supabase.from("nearby_messages").insert({ id, to_id: toId, body: String(body).trim().slice(0, 500) }).select(MSG).single();
  if (!error) return data;
  if (error.code) {
    const { data: had } = await supabase.from("nearby_messages").select(MSG).eq("id", id).maybeSingle();
    if (had) return had;
  }
  throw error;
}

export async function blockNearby(otherId) {
  if (!supabase) throw new Error("offline");
  const { error } = await supabase.from("nearby_blocks").upsert({ blocked_id: otherId });
  if (error) throw error;
}

// свои сообщения сразу (Realtime отдаёт только строки, разрешённые RLS). Своя тема на подписку — см. booking-api.
export function subscribeNearbyMessages(onMessage) {
  if (!supabase) return () => {};
  const ch = supabase
    .channel(`near-chat-${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "nearby_messages" }, (p) => onMessage(p.new))
    .subscribe();
  return () => supabase.removeChannel(ch);
}

// кого я заблокировал (только свои строки — RLS)
export async function fetchMyBlocks() {
  if (!supabase) return [];
  const { data, error } = await supabase.from("nearby_blocks").select("blocked_id");
  if (error) throw error;
  return data.map((x) => x.blocked_id);
}

export async function unblockAllNearby() {
  if (!supabase) throw new Error("offline");
  const { data } = await supabase.auth.getUser();
  if (!data?.user) return;
  const { error } = await supabase.from("nearby_blocks").delete().eq("user_id", data.user.id);
  if (error) throw error;
}
