// @ts-check
import { supabase } from "./supabase";
import { compressImage } from "./agency/compressImage";
import { cityFromRow } from "./cities";
import { todayKey } from "./data";
import { isDuplicateBooking, sameRequest } from "./booking/booking-request";
import { pokeEvents } from "./booking/booking-api";

// Строки из таблиц Supabase → объекты в том же виде, что в data.js.
// Переводы лежат в колонке i18n как {"en": {...}} с теми же именами полей, что в data.js
// (title, group, meeting, …) — их раскладываем в объект, чтобы работал loc().

const LANG_KEY = /^[a-z]{2}$/;
/** @param {import("./types").Json} i18n */
const i18nBlocks = (i18n) =>
  Object.fromEntries(Object.entries(i18n || {}).filter(([k, v]) => LANG_KEY.test(k) && v && typeof v === "object"));

/** @param {import("./types").TourRow} r */
export function tourFromRow(r) {
  return {
    id: r.id,
    agencyId: r.agency_id,
    regions: r.regions || ["osh"], // путь по городам, первый — старт
    category: r.category,
    type: r.type,
    title: r.title,
    place: r.place,
    duration: /^\d+$/.test(r.duration) ? Number(r.duration) : r.duration,
    price: r.price == null ? null : Number(r.price), // null — цена по запросу
    rating: r.rating == null ? null : Number(r.rating),
    reviews: r.reviews ?? 0,
    // агентство с аккаунтом — имя и метка «проверено» из agencies; туры с сайтов — только agency_name
    agencyName: r.agency?.name || r.agency_name,
    agencyVerified: Boolean(r.agency?.verified),
    agencyLogo: r.agency?.logo_url || null,
    agencyFounded: r.agency?.founded_year || null,
    agencyTourists: r.agency?.tourists_per_year || null, // примерно в год
    url: r.source_url,
    badge: r.badge,
    lang: r.langs,
    image: r.images?.[0] || "",
    images: r.images || [],
    lat: r.lat,
    lng: r.lng,
    freeCancel: r.free_cancel,
    group: r.group_size,
    meeting: r.meeting,
    description: r.description,
    highlights: r.highlights || [],
    includes: r.includes || [],
    itinerary: r.itinerary || [], // [{ time, title }] — программа по времени
    ...i18nBlocks(r.i18n),
  };
}

// Туры, города и настройки из базы. null — база не настроена.
export async function fetchContent() {
  if (!supabase) return null;
  const [tours, config, cities, walks] = await Promise.all([
    supabase.from("tours").select("*, agency:agencies(name, verified, logo_url, founded_year, tourists_per_year)").eq("published", true).order("sort").order("created_at"),
    supabase.from("app_config").select("min_version, nearby_on").maybeSingle(), // не пришли — туры всё равно показываем
    supabase.from("cities").select("*").order("sort"),
    supabase.from("walks").select("id, hidden, data").order("created_at"), // правки и новые прогулки поверх вшитых (walks.js)
  ]);
  if (tours.error) throw tours.error;
  return {
    tours: tours.data.map(tourFromRow),
    config: config.data ? { minVersion: config.data.min_version, nearbyOn: config.data.nearby_on } : null,
    cities: cities.data?.length ? cities.data.map(cityFromRow) : null,
    walks: walks.data,
  };
}

// места города для карты: { version, list }
/** @param {string} cityId */
export async function fetchCityPlaces(cityId) {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("city_places", { p_city: cityId });
  if (error) throw error;
  return data;
}

// занятые дни тура на год вперёд (booking/seats.js); свободных дней в ответе нет
/** @param {string} tourId @param {string[]} times @returns {Promise<Record<string, number>>} */
export async function fetchTourDays(tourId, times) {
  if (!supabase) return {};
  const { data, error } = await supabase.rpc("tour_days", { p_tour: tourId, p_times: times });
  if (error) throw error;
  return /** @type {Record<string, number>} */ (data);
}

// Заявка на бронь (только из аккаунта). Сумму и агентство база берёт из тура сама
// (триггер booking_fill); total_usd — сколько видел человек: не совпало — «price_changed», см. booking/booking-request.js.
/** @param {import("./types").BookingEntry} entry @param {string} lang @returns {Promise<{ synced: boolean, id?: string }>} */
export async function submitBookingRequest(entry, lang) {
  if (!supabase) return { synced: false };
  const row = {
    code: entry.code,
    tour_id: entry.exp.id,
    date: entry.date,
    guests: entry.guests,
    name: entry.name,
    contact: entry.contact,
    start_time: entry.startTime || null,
    total_usd: entry.total,
    lang,
  };
  const { data: sess } = await supabase.auth.getSession();
  if (!sess?.session) throw new Error("not_signed_in");
  const { data, error } = await supabase.from("booking_requests").insert(row).select("id").single();
  // 23505 — такой код уже есть: первая попытка дошла, а ответ потерялся (обрыв связи). Это не ошибка,
  // если с тех пор форму не правили: иначе у агентства не то, что видит человек
  if (error?.code === "23505") {
    const { data: had } = await supabase.from("booking_requests").select("id, tour_id, date, guests, start_time, name, contact").eq("code", row.code).eq("user_id", sess.session.user.id).maybeSingle();
    if (had || isDuplicateBooking(error)) pokeEvents(); // заявка есть в базе — пусть появится и в «моих поездках»
    if (had && sameRequest(row, had)) return { synced: true, id: had.id };
    if (had) throw Object.assign(new Error("already_sent"), { sentDate: had.date });
  }
  if (error) throw error;
  return { synced: true, id: data.id };
}

/** @param {string} code */
export async function cancelBookingRequest(code) {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc("cancel_booking", { p_code: code });
  if (error) throw error;
  return Boolean(data);
}

// ── Аккаунт: свои брони и профиль ──────────────────────────────
// Вход не обновился (нет сети) — запрос ушёл бы без него, и база ответила бы «пусто». Это не «данных нет»:
// пустое нельзя ни записать поверх аккаунта, ни принять за «агентства нет».
/** @param {string} userId */
export async function requireSession(userId) {
  if (!supabase) throw new Error("no_session");
  const { data } = await supabase.auth.getSession();
  if (data?.session?.user?.id !== userId) throw new Error("no_session");
}

// В базе у заявки только id тура — сам тур берём из каталога.
/** @param {import("./db-types").Tables<"booking_requests"> & { tour?: import("./types").TourRow | null }} r @param {(id: string) => import("./types").Tour | undefined} byId */
export function bookingFromRow(r, byId) {
  // тура нет в каталоге (сняли с показа, перепроверка) — берём тот, что пришёл вместе с бронью
  // (база отдаёт туристу тур его брони: tours_read, playbooks/full-review/toolbox/02-audit-fixes.sql)
  const exp = byId(r.tour_id) || (r.tour ? tourFromRow(r.tour) : null);
  return {
    id: r.id, // для чата и «поездки»
    code: r.code,
    exp,
    date: r.date,
    startTime: r.start_time || null, // что выбрал турист; точное время назначает агентство (meetAt)
    guests: r.guests,
    total: r.total_usd == null ? null : Number(r.total_usd),
    name: r.name,
    contact: r.contact,
    status: r.status, // агентство подтвердило — увидим здесь
    meetAt: r.meet_at,
    note: r.agency_note,
    declineReason: r.decline_reason,
    paidAt: r.paid_at || null, // бронь (10%) оплачена картой через Freedom Pay — пишет только сервер
    paidAmount: r.paid_amount ?? null,
    paidCurrency: r.paid_currency || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    synced: true,
  };
}

// Только свои заявки. Фильтр по user_id обязателен: у владельца агентства
// есть право читать ещё и заявки его агентства, они в билеты туриста не нужны.
/** @param {string} userId @param {(id: string) => import("./types").Tour | undefined} byId */
export async function fetchMyBookings(userId, byId) {
  if (!supabase) return [];
  await requireSession(userId);
  const [{ data, error }, trips] = await Promise.all([
    supabase
      .from("booking_requests")
      .select("*, tour:tours(*, agency:agencies(name, verified, logo_url, founded_year, tourists_per_year))")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    // гид и связь ближайших поездок — вместе с бронями, чтобы билет открылся без сети; не пришли — остаются прежние (mergeBookings)
    supabase.rpc("my_trips"),
  ]);
  if (error) throw error;
  const tripOf = /** @type {Record<string, import("./types").Trip>} */ (trips.data || {});
  return data.map((r) => {
    const booking = bookingFromRow(r, byId);
    return tripOf[r.id] ? { ...booking, trip: tripOf[r.id] } : booking;
  });
}

/** @param {string} userId */
export async function fetchProfile(userId) {
  if (!supabase) return null;
  await requireSession(userId);
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

// Для профиля: есть ли у пользователя агентство и права модерации (входы в кабинет и /admin)
/** @param {string} userId */
export async function fetchAccountRoles(userId) {
  if (!supabase) return { agency: null, admin: false, guide: null };
  await requireSession(userId);
  // гид: агентство вписало его почту или телефон — привязываем при входе (06-guide-accounts.sql)
  await supabase.rpc("claim_guide").then(() => {}, () => {});
  const [agency, admin, guides] = await Promise.all([
    supabase.from("agencies").select("name, status").eq("owner_user_id", userId).maybeSingle(),
    supabase.rpc("is_admin"),
    supabase.from("guides").select("id, name, photo_url, active, agency:agencies(name, status)").eq("user_id", userId),
  ]);
  // сбой сети ≠ «нет агентства»: иначе агентство откроется как турист
  if (agency.error || admin.error || guides.error) throw agency.error || admin.error || guides.error;
  const mine = (guides.data || []).filter((g) => g.active && g.agency?.status !== "blocked");
  return { agency: agency.data || null, admin: Boolean(admin.data), guide: mine.length ? { ids: mine.map((g) => g.id), name: mine[0].name, agencyName: mine[0].agency?.name } : null };
}

// Удалить свой аккаунт навсегда (App Store / Google Play требуют). Права проверяет база:
// playbooks/store-release/toolbox/01-delete-account.sql
export async function deleteMyAccount() {
  if (!supabase) throw new Error("offline");
  // фото профиля — до удаления аккаунта: потом прав на свою папку уже не будет
  const { data: sess } = await supabase.auth.getSession();
  if (sess?.session) {
    const uid = sess.session.user.id;
    // удалить не дадут (решает база) — тогда и фото не трогаем
    const today = todayKey();
    const { data: trips } = await supabase.from("booking_requests").select("id").eq("user_id", uid).eq("status", "confirmed").not("paid_at", "is", null).gte("date", today).limit(1);
    if (trips?.length) throw new Error("paid_booking");
    await clearAvatars(uid).catch(() => {});
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw error;
}

/** @param {string} userId @param {Partial<import("./db-types").TablesInsert<"profiles">>} patch */
export async function saveProfile(userId, patch) {
  if (!supabase) return;
  const { error } = await supabase.from("profiles").upsert({ id: userId, ...patch });
  if (error) throw error;
}

// Фото профиля: бакет avatars, папка = id пользователя (playbooks/store-release/toolbox/03-profile-avatar.sql).
// Новое фото — новый файл (иначе телефон покажет старое из кэша); старые удаляются при сохранении профиля.
/** @param {string} userId @param {File | import("./types").PhoneFile} file */
export async function uploadAvatar(userId, file) {
  if (!supabase) throw new Error("offline");
  const f = await compressImage(file, 512);
  const ext = (f.name.match(/\.\w+$/) || [".jpg"])[0].toLowerCase();
  const path = `${userId}/${Date.now()}${ext}`;
  const { error } = await supabase.storage.from("avatars").upload(path, f.body || f, { contentType: f.type, cacheControl: "31536000" });
  if (error) throw error;
  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}

// ссылка на наше фото → путь в бакете (чужие ссылки, например фото из Google, → undefined)
/** @param {string | null | undefined} url */
export const avatarPath = (url) => (url && url.includes("/avatars/") ? decodeURIComponent(url.split("/avatars/")[1]) : undefined);

// удалить все фото профиля, кроме keep (путь в бакете)
/** @param {string} userId @param {string} [keep] */
export async function clearAvatars(userId, keep) {
  if (!supabase) return;
  const { data, error } = await supabase.storage.from("avatars").list(userId);
  if (error) throw error;
  const paths = (data || []).map((o) => `${userId}/${o.name}`).filter((p) => p !== keep);
  if (paths.length) await supabase.storage.from("avatars").remove(paths);
}

// Оплата брони картой (Freedom Pay): включается VITE_PAYMENTS=freedompay (сайт) и EXPO_PUBLIC_PAYMENTS=freedompay (телефон),
// когда на сервере есть ключи — playbooks/store-release/toolbox/freedompay.md.
// Сервер (supabase/functions/pay-init) проверяет, что бронь своя и подтверждена, и отдаёт ссылку на оплату.
/* global process */
export const paymentsOn =
  import.meta.env?.VITE_PAYMENTS === "freedompay" || (typeof process !== "undefined" && process.env.EXPO_PUBLIC_PAYMENTS === "freedompay");
/** @param {{ booking_id: string, app?: boolean, quote?: boolean }} body */
async function payInit(body) {
  if (!supabase) throw new Error("offline");
  const { data, error } = await supabase.functions.invoke("pay-init", { body });
  if (error) throw error;
  return data;
}
// app — платят из приложения: после оплаты сайт предложит вернуться в него
/** @param {string} bookingId @param {{ app?: boolean }} [options] */
export async function startPayment(bookingId, { app = false } = {}) {
  const data = await payInit({ booking_id: bookingId, app });
  if (!data?.url) throw new Error("no_url");
  return data.url;
}
// сколько спишется: { amount, currency } — считает сервер, счёт не создаёт
/** @param {string} bookingId */
export async function fetchPayQuote(bookingId) {
  const data = await payInit({ booking_id: bookingId, quote: true });
  if (!(data?.amount > 0)) throw new Error("no_quote");
  return data;
}
