import { supabase } from "../supabase";
import { compressImage } from "./compressImage";

// Запросы кабинета агентства и панели модерации.
// Что кому можно — решает база (supabase/agency.sql: RLS + триггеры agency_guard / tour_guard),
// здесь только удобные обёртки.

const PHOTOS = "tour-photos";
const DOCS = "agency-docs";

function check({ data, error }) {
  if (error) throw error;
  return data;
}

const rand = () => Math.random().toString(36).slice(2, 10);

// ── агентство ──────────────────────────────────────────────────
export async function fetchMyAgency(userId) {
  return check(await supabase.from("agencies").select("*").eq("owner_user_id", userId).maybeSingle());
}

const AGENCY_FIELDS = ["name", "legal_name", "inn", "license_no", "address", "phone", "telegram", "email", "website", "about", "logo_url", "doc_paths", "founded_year", "tourists_per_year"];
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => k in obj).map((k) => [k, obj[k]]));

export async function saveAgency(userId, form, existingId) {
  const row = pick(form, AGENCY_FIELDS);
  for (const k of ["founded_year", "tourists_per_year"]) if (k in row) row[k] = Number(row[k]) || null;
  if (existingId) {
    return check(await supabase.from("agencies").update(row).eq("id", existingId).select().single());
  }
  return check(await supabase.from("agencies").insert({ ...row, owner_user_id: userId }).select().single());
}

// file — File из браузера или { name, type, body: ArrayBuffer } из телефона (mobile/lib/agency/files.js, уже сжат)
// Документы видят только владелец и админ (приватный бакет)
export async function uploadDoc(agencyId, file) {
  const f = await compressImage(file, 2400);
  const ext = (f.name.match(/\.\w+$/) || [".bin"])[0].toLowerCase();
  const path = `${agencyId}/${Date.now()}-${rand()}${ext}`;
  check(await supabase.storage.from(DOCS).upload(path, f.body || f, { contentType: f.type }));
  return path;
}

export async function removeDoc(path) {
  check(await supabase.storage.from(DOCS).remove([path]));
}

export async function docUrl(path) {
  const data = check(await supabase.storage.from(DOCS).createSignedUrl(path, 600));
  return data.signedUrl;
}

// Открыть документ в новой вкладке. Окно открываем сразу — после await браузер его заблокирует.
export async function openDoc(path) {
  const w = window.open("", "_blank");
  try {
    const url = await docUrl(path);
    if (w) w.location.href = url;
    else window.location.href = url;
  } catch (err) {
    w?.close();
    console.warn("Документ не открылся", err);
  }
}

// Фото туров и логотип — публичный бакет, путь <agency_id>/…
export async function uploadPhoto(agencyId, file) {
  const f = await compressImage(file);
  const ext = (f.name.match(/\.\w+$/) || [".jpg"])[0].toLowerCase();
  const path = `${agencyId}/${Date.now()}-${rand()}${ext}`;
  check(await supabase.storage.from(PHOTOS).upload(path, f.body || f, { contentType: f.type, cacheControl: "31536000" }));
  return supabase.storage.from(PHOTOS).getPublicUrl(path).data.publicUrl;
}

// URL → путь в бакете (для удаления). Чужие ссылки не трогаем.
export async function removePhoto(url) {
  const marker = `/object/public/${PHOTOS}/`;
  const i = url.indexOf(marker);
  if (i < 0) return;
  await supabase.storage.from(PHOTOS).remove([decodeURIComponent(url.slice(i + marker.length))]);
}

// фото из before, которых нет в after, — убрать из хранилища (тихо): брошенные загрузки
// и снятые с тура фото не должны оставаться на сервере
export function dropUnusedPhotos(before = [], after = []) {
  for (const url of before || []) if (!(after || []).includes(url)) removePhoto(url).catch(() => {});
}

// ── туры агентства ─────────────────────────────────────────────
export async function fetchMyTours(agencyId) {
  return check(
    await supabase.from("tours").select("*").eq("agency_id", agencyId).order("updated_at", { ascending: false })
  );
}

const TOUR_FIELDS = ["title", "regions", "category", "type", "place", "duration", "price", "langs", "group_size", "meeting", "description", "highlights", "includes", "images", "lat", "lng", "free_cancel", "source_url", "status", "itinerary"];

// тур начинается в новом для агентства городе — город добавляется агентству сам.
// Список перечитываем: в открытом кабинете он мог устареть, и мы бы стёрли города, добавленные раньше
async function addAgencyCity(agencyId, cityId) {
  const { service_regions: now } = check(await supabase.from("agencies").select("service_regions").eq("id", agencyId).single());
  if (now.includes(cityId)) return;
  check(await supabase.from("agencies").update({ service_regions: [...now, cityId] }).eq("id", agencyId));
}

export async function saveTour(agencyId, form, id) {
  const row = pick(form, TOUR_FIELDS);
  await addAgencyCity(agencyId, row.regions[0]);
  if (id) return check(await supabase.from("tours").update(row).eq("id", id).select().single());
  return check(await supabase.from("tours").insert({ ...row, agency_id: agencyId }).select().single());
}

export async function setMyTourStatus(id, status) {
  return check(await supabase.from("tours").update({ status }).eq("id", id).select().single());
}

// Удаляем тур, потом его фото из хранилища (иначе файлы остаются навсегда).
// Тур с заявками база удалить не даст — тогда фото не трогаем.
export async function deleteTour(row) {
  check(await supabase.from("tours").delete().eq("id", row.id));
  await Promise.all((row.images || []).map((u) => removePhoto(u).catch(() => {})));
}

// agencyId null — заявки на туры без кабинета, их ведёт админ
const ofAgency = (q, col, id) => (id ? q.eq(col, id) : q.is(col, null));

// ── заявки ─────────────────────────────────────────────────────
// длительность и программа — чтобы знать, в какой день тур кончается (booking-filter.js)
const BOOKING_COLS = "*, tour:tours(title, images, duration, itinerary, group_size)";

// многодневный тур, который начался до сегодня, ещё может идти
const monthAgo = () => new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

// 200 последних и все живые: поездка, забронированная давно, не должна выпасть из «Скоро»
export async function fetchAgencyBookings(agencyId) {
  const rows = () => ofAgency(supabase.from("booking_requests").select(BOOKING_COLS), "agency_id", agencyId);
  const [last, live] = (await Promise.all([
    rows().order("created_at", { ascending: false }).limit(200),
    rows().in("status", ["pending", "confirmed"]).gte("date", monthAgo()).order("date").limit(500),
  ])).map(check);
  const seen = new Set(last.map((b) => b.id));
  return [...last, ...live.filter((b) => !seen.has(b.id))].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// одна заявка — для экрана заявки (в списке есть не все)
export async function fetchAgencyBooking(id) {
  return check(await supabase.from("booking_requests").select(BOOKING_COLS).eq("id", id).maybeSingle());
}

// подтвердить с деталями для туриста / поправить детали / отклонить с причиной
// (какие переходы статуса можно — решает booking_guard в базе)
// booking — строка, которую видит человек: статус уже сменил кто-то другой → не перетираем
export async function updateBooking(booking, patch) {
  const row = pick(patch, ["status", "guide_id", "meet_at", "agency_note", "decline_reason"]);
  const fresh = check(
    await supabase.from("booking_requests").update(row).eq("id", booking.id).eq("status", booking.status).select(BOOKING_COLS).maybeSingle()
  );
  if (!fresh) throw new Error("bad status change");
  return fresh;
}

// непрочитанные сообщения туристов по заявкам агентства: { booking_id: число }
export async function fetchUnreadByBooking(agencyId) {
  return check(await supabase.rpc("agency_unread", { p_agency: agencyId || null }));
}

// сколько раз открыли каждый тур и сколько заявок пришло: { id тура: { view, created } }
export const STATS_DAYS = 30;
export async function fetchTourStats(agencyId) {
  return check(await supabase.rpc("agency_tour_stats", { p_agency: agencyId, p_days: STATS_DAYS }));
}

// ── гиды ───────────────────────────────────────────────────────
export async function fetchGuides(agencyId) {
  if (!agencyId) return []; // тур без кабинета — гидов нет
  return check(await supabase.from("guides").select("*").eq("agency_id", agencyId).order("created_at"));
}

const GUIDE_FIELDS = ["name", "photo_url", "langs", "phone", "email", "show_phone", "active", "days_off"];

export async function saveGuide(agencyId, form, id) {
  const row = pick(form, GUIDE_FIELDS);
  if (id) return check(await supabase.from("guides").update(row).eq("id", id).select().single());
  return check(await supabase.from("guides").insert({ ...row, agency_id: agencyId }).select().single());
}

// { id гида: { seats, why } } — кто возьмёт эту заявку во время at (null — время ещё не выбрано)
export async function fetchBookingGuides(bookingId, at) {
  return check(await supabase.rpc("booking_guides", { p_booking: bookingId, p_at: at }));
}

// гида в заявках удалить нельзя без потери истории — база сама обнулит guide_id (on delete set null)
export async function deleteGuide(row) {
  check(await supabase.from("guides").delete().eq("id", row.id));
  if (row.photo_url) await removePhoto(row.photo_url).catch(() => {});
}

// ── админ платформы ────────────────────────────────────────────
export async function fetchIsAdmin() {
  const data = check(await supabase.rpc("is_admin"));
  return Boolean(data);
}

// оплаченные брони и платежи, которые надо вернуть руками (события refund пишет pay-result)
export async function fetchPayments() {
  const [paid, refunds] = await Promise.all([
    supabase
      .from("booking_requests")
      .select("*, tour:tours(title), agency:agencies(name)")
      .not("paid_at", "is", null)
      .order("paid_at", { ascending: false })
      .limit(200),
    supabase.from("booking_events").select("id, payload, created_at").eq("kind", "refund").order("created_at", { ascending: false }).limit(50),
  ]);
  return { paid: check(paid), refunds: check(refunds) };
}

// деньги по платежу вернули в кабинете Freedom Pay — отметку видят все админы
export async function markRefunded(payment) {
  return check(await supabase.rpc("admin_refund_done", { p_payment: payment }));
}

// после возврата денег в кабинете Freedom Pay; false — бронь уже не активна
export async function cancelPaidBooking(id) {
  return check(await supabase.rpc("admin_cancel_paid", { p_booking: id }));
}

export async function fetchAgencies() {
  return check(await supabase.from("agencies").select("*").order("created_at", { ascending: false }));
}

function needReason(reason) {
  const r = (reason || "").trim();
  if (!r) throw new Error("reason_required");
  return r;
}

const mustChange = (rows) => {
  if (!rows?.length) throw Object.assign(new Error("changed"), { stale: true });
};

// seen — строка, которую видел админ. У agencies нет updated_at, поэтому сверяем сами поля
export async function reviewAgency(seen, status, reason) {
  const reject_reason = status === "approved" ? null : needReason(reason);
  let q = supabase.from("agencies").update({ status, reject_reason }).eq("id", seen.id);
  for (const k of ["name", "logo_url", "legal_name", "inn", "license_no"]) q = seen[k] == null ? q.is(k, null) : q.eq(k, seen[k]);
  mustChange(check(await q.eq("doc_paths", `{${seen.doc_paths.join(",")}}`).select("id")));
}

export async function fetchToursForReview() {
  return check(
    await supabase
      .from("tours")
      .select("*, agency:agencies(name, status)")
      .not("agency_id", "is", null)
      .order("submitted_at", { ascending: true, nullsFirst: false })
  );
}

// seen.updated_at — версия, которую видел админ: агентство успело поправить тур → ничего не меняем
export async function reviewTour(seen, status, reason) {
  const reject_reason = status === "published" ? null : needReason(reason);
  mustChange(
    check(await supabase.from("tours").update({ status, reject_reason }).eq("id", seen.id).eq("updated_at", seen.updated_at).select("id"))
  );
}

// скрыть тур или все туры агентства до разбора жалобы / показать снова; kind: "tour" | "agency"
export async function setPause(kind, id, on) {
  check(await supabase.rpc("moderation_pause", { p_kind: kind, p_id: id, p_on: on }));
}

export async function fetchAudit() {
  return check(
    await supabase
      .from("audit_log")
      .select("id, at, actor_role, entity, title, old_status, new_status, reason")
      .order("at", { ascending: false })
      .limit(100)
  );
}

export async function fetchFunnel(days) {
  return check(await supabase.rpc("funnel", { p_days: days }));
}

// что делают без гида: { walk_open: { n, cities: [[город, сколько], …] }, … }
export const USAGE = ["walk_open", "route_add", "route_build", "share", "search_empty"];
export async function fetchUsage(days) {
  const rows = check(await supabase.rpc("usage_report", { p_days: days }));
  return Object.fromEntries(USAGE.map((event) => {
    const own = rows.filter((r) => r.event === event);
    return [event, { n: own.reduce((sum, r) => sum + r.n, 0), cities: own.map((r) => [r.city, r.n]) }];
  }));
}

// подтверждённые поездки гида — для ленты дней в его карточке
export async function fetchGuideTrips(guideId) {
  return check(
    await supabase.from("booking_requests").select("date, guests, tour:tours(duration, itinerary)")
      .eq("guide_id", guideId).eq("status", "confirmed").gte("date", monthAgo()).limit(500)
  );
}

// ── кабинет гида ───────────────────────────────────────────────
// брони, где этот гид назначен (права — booking_read_guide в 06-guide-accounts.sql)
export async function fetchGuideBookings(guideIds) {
  if (!guideIds.length) return [];
  // берём с конца: иначе после 200 поездок новые не видны; экрану отдаём по порядку дат
  const rows = check(
    await supabase
      .from("booking_requests")
      .select("*, tour:tours(title, images, meeting)")
      .in("guide_id", guideIds)
      .in("status", ["confirmed", "done"])
      .order("date", { ascending: false })
      .limit(200)
  );
  return rows.reverse();
}

// ── прогулки: правки и новые поверх вшитых (src/walks.js), пишет только админ ──
export async function fetchWalks() {
  return check(await supabase.from("walks").select("id, hidden, data").order("created_at"));
}

export async function saveWalk(id, data, hidden) {
  return check(await supabase.from("walks").upsert({ id, data, hidden }).select().single());
}

export async function deleteWalk(id) {
  return check(await supabase.from("walks").delete().eq("id", id).select());
}
