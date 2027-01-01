import { useEffect, useState } from "react";
import { fetchGuideTrips } from "./agency-api";
import { guestsByDay } from "./booking-filter";

// Поездки гида для ленты выходных: { "2027-01-10": 4 } — сколько гостей он ведёт в этот день
const NONE = {};
export function useGuideTrips(guideId) {
  const [trips, setTrips] = useState(NONE);
  useEffect(() => {
    if (!guideId) return undefined;
    let off = false;
    fetchGuideTrips(guideId)
      .then((rows) => !off && setTrips(guestsByDay(rows)))
      .catch((err) => console.warn("Поездки гида не пришли", err)); // выходные можно ставить и без них
    return () => {
      off = true;
    };
  }, [guideId]);
  return trips;
}
