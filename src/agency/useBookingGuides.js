import { useEffect, useState } from "react";
import { fetchBookingGuides } from "./agency-api.js";

// Кто из гидов возьмёт эту заявку в выбранное время: { id гида: { seats, why } }. null — не пришло: решит база при подтверждении
export function useBookingGuides(booking, time) {
  const [slots, setSlots] = useState(null);
  const at = time ? `${booking.date}T${time}:00+06:00` : null;
  useEffect(() => {
    if (!booking.agency_id) return;
    let off = false;
    fetchBookingGuides(booking.id, at).then(
      (d) => !off && setSlots(d),
      (err) => console.warn(err)
    );
    return () => {
      off = true;
    };
  }, [booking.id, booking.agency_id, booking.updated_at, at]);
  return slots;
}
