import { supabase } from "./supabase";

// Отзывы о турах (таблица tour_reviews, playbooks/reviews/toolbox/01-reviews.sql). Общие для сайта и телефона.
// Нет Supabase — { list: [], ready: false }: экран говорит «отзывы скоро».
const COLS = "id, tour_id, user_id, author_name, rating, body, created_at";

const readyOf = (error) => !error || !/tour_reviews|relation|schema cache/i.test(error.message || "");

export async function fetchReviews(tourId) {
  if (!supabase) return { list: [], ready: false };
  const { data, error } = await supabase.from("tour_reviews").select(COLS).eq("tour_id", tourId).order("created_at", { ascending: false }).limit(100);
  if (error) return { list: [], ready: readyOf(error), error };
  return { list: data, ready: true };
}

export async function fetchMyReviews(userId) {
  if (!supabase || !userId) return { list: [], ready: false };
  const { data, error } = await supabase.from("tour_reviews").select(COLS).eq("user_id", userId).order("created_at", { ascending: false });
  if (error) return { list: [], ready: readyOf(error), error };
  return { list: data, ready: true };
}

// отзывы обо всех турах агентства
export async function fetchReviewsForTours(tourIds) {
  if (!supabase || !tourIds.length) return { list: [], ready: !!supabase };
  const { data, error } = await supabase.from("tour_reviews").select(COLS).in("tour_id", tourIds).order("created_at", { ascending: false }).limit(200);
  if (error) return { list: [], ready: readyOf(error), error };
  return { list: data, ready: true };
}

// отзыв — только после своей поездки (так же решает база: политика tour_reviews_insert)
export async function canReview(tourId, userId) {
  if (!supabase || !userId) return false;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bishkek" });
  const { data } = await supabase
    .from("booking_requests")
    .select("id")
    .eq("tour_id", tourId)
    .eq("user_id", userId)
    .or(`status.eq.done,and(status.eq.confirmed,date.lt.${today})`)
    .limit(1);
  return Boolean(data?.length);
}

// имя ставит база — из профиля; свой отзыв: новый или правка (один на тур)
export async function saveReview({ tourId, rating, body }) {
  const text = String(body || "").trim();
  const stars = Math.round(Number(rating));
  if (!supabase) throw new Error("offline");
  if (!(stars >= 1 && stars <= 5) || text.length < 3 || text.length > 1000) throw new Error("invalid");
  const { data, error } = await supabase
    .from("tour_reviews")
    .upsert({ tour_id: tourId, rating: stars, body: text }, { onConflict: "tour_id,user_id" })
    .select(COLS)
    .single();
  if (error) throw error;
  return data;
}

export async function deleteReview(id) {
  if (!supabase) throw new Error("offline");
  const { error } = await supabase.from("tour_reviews").delete().eq("id", id);
  if (error) throw error;
}

export const avgRating = (list) => (list.length ? Math.round((list.reduce((s, r) => s + r.rating, 0) / list.length) * 10) / 10 : null);
