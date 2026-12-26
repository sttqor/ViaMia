// Бронь из кабинета (строка booking_requests) → вид, который ждёт ChatScreen.
export function chatBooking(b) {
  return {
    id: b.id,
    code: b.code,
    status: b.status,
    date: b.date,
    exp: { id: b.tour_id, title: b.tour?.title || b.tour_id },
    createdAt: b.created_at,
    updatedAt: b.updated_at,
  };
}
