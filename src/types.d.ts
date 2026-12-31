// Общие типы для проверки `npm run typecheck` (tsconfig.check.json). Код остаётся на JS, типы — в JSDoc.
import type { Database, Json, Tables } from "./db-types";

export type { Database };
export type BookingStatus = "pending" | "confirmed" | "declined" | "cancelled" | "done" | "expired";
export type ReportKind = "nearby" | "message" | "review" | "tour";
export type Lang = string;

export type PlanItem = { time?: string; title?: string };
export type PlanDay = { label: string; title: string; items: PlanItem[] };

/** строка таблицы + агентство из запроса fetchContent */
export type TourRow = Omit<Tables<"tours">, "agencies" | "tour_content_hash"> & {
  agency?: { name: string | null; verified: boolean | null; logo_url: string | null; founded_year: number | null; tourists_per_year: number | null } | null;
};

/** тур в приложении: tourFromRow, data.js или прогулка из selfTours.js */
export type Tour = {
  id: string;
  title?: string;
  duration?: string | number | null;
  itinerary?: PlanItem[];
  highlights?: string[];
  regions?: string[];
  agencyId?: string | null;
  price?: number | null;
  group?: string | null;
  selfGuided?: boolean;
};

/** бронь на устройстве; status нет у броней старых версий */
export type Booking = {
  code: string;
  id?: string;
  status?: BookingStatus;
  date: string;
  synced?: boolean;
  createdAt?: string;
  exp?: Tour;
};

/** то, что человек выбрал в форме: по этим полям сверяем повтор заявки */
export type BookingKey = Pick<Tables<"booking_requests">, "tour_id" | "date" | "guests" | "start_time" | "name" | "contact">;
export type BookingEntry = { code: string; exp: Tour; date: string; startTime?: string | null; guests: number; total?: number | null; name: string; contact: string };

/** ответ my_trip */
export type Trip = {
  status: BookingStatus;
  updated_at: string;
  meet_at: string | null;
  note: string | null;
  unread: number;
  guide?: { name: string; phone?: string | null; photo_url?: string | null; langs?: string[] } | null;
  agency?: { name: string; phone?: string | null; telegram?: string | null } | null;
};
export type Message = Pick<Tables<"booking_messages">, "id" | "body" | "from_agency" | "from_guide" | "created_at" | "sender_id" | "reply_to" | "edited_at" | "deleted_at" | "reactions">;

/** t() и форматы из useSettings() */
export type T = (key: string, vars?: { [name: string]: string | number }) => string;
export type Words = { t: T; fmtDate: (date: string) => string; fmtDuration: (minutes: number) => string };

/** фото с телефона: mobile/lib/agency/files.js */
export type PhoneFile = { name: string; type: string; body: ArrayBuffer };
declare global {
  // Expo подставляет EXPO_PUBLIC_* при сборке, на сайте process нет
  const process: { env: { [name: string]: string | undefined } };
}

export type Bbox = [west: number, south: number, east: number, north: number];
export type City = {
  id: string;
  kind: string;
  name: string;
  i18n: { [lang: string]: { name?: string } | undefined };
  lat: number;
  lng: number;
  zoom: number;
  bbox: Bbox | null;
  status: string;
  version: number;
};
export type LngLat = [lng: number, lat: number];
export type Lists = { saved: string[]; route: string[] };
export type { Json };
