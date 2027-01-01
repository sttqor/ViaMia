// @ts-check
// Заявка без экрана и сети: сколько гостей можно, дошла ли та же заявка, что сказать об ошибке (сайт и телефон).
// Тесты — src/booking-request.test.mjs.
import { groupLimit } from "../group-limit.js";

const MAX_GUESTS = 10;
/** @param {Pick<import("../types").Tour, "group">[]} tours */
export const guestsMax = (tours) => Math.min(MAX_GUESTS, ...tours.map((x) => groupLimit(x.group) || MAX_GUESTS));

// had — строка базы с тем же кодом: первая попытка дошла, а ответ потерялся. После неё форму могли поправить
/** @param {import("../types").BookingKey} row @param {import("../types").BookingKey} had */
export const sameRequest = (row, had) =>
  /** @type {const} */ (["tour_id", "date", "guests", "start_time", "name", "contact"]).every((k) => (row[k] ?? null) === (had[k] ?? null));

/** @param {unknown} err @param {string} code */
const has = (err, code) => err instanceof Object && "message" in err && String(err.message).includes(code);
// агентство поменяло цену, пока форма была открыта
/** @param {unknown} err */
export const isPriceChanged = (err) => has(err, "price_changed");
// живая заявка на этот тур и день уже есть (индекс booking_no_dup, 08-request-flow.sql)
/** @param {unknown} err */
export const isDuplicateBooking = (err) => has(err, "booking_no_dup");
// последнего свободного гида заняли, пока форма была открыта, — перечитать дни (useSeats.js)
/** @param {unknown} err */
export const isDayFull = (err) => has(err, "day_full");
// наш каталог устарел (цена, размер группы) — перечитать перед повтором
/** @param {unknown} err */
export const isStaleTour = (err) => isPriceChanged(err) || has(err, "too_many_guests");

// null — причина неизвестна или нет сети: экран покажет общий текст
/** @param {(Error & { sentDate?: string }) | null | undefined} err @param {import("../types").Tour} tour @param {import("../types").Words} words @returns {string | null} */
export function bookingErrorText(err, tour, { t, fmtDate, fmtDuration }) {
  // лимит заявок в базе (04-hardening.sql): «rate_limited:7» — ждать 7 минут
  const wait = String(err?.message).match(/rate_limited:(\d+)/);
  if (wait) return t("booking.errRate", { t: fmtDuration(Number(wait[1])) });
  if (err?.sentDate) return t("booking.errSent", { date: fmtDate(err.sentDate) });
  if (has(err, "too_many_guests")) return t("booking.errGuests", { n: guestsMax([tour]) });
  if (isDayFull(err)) return t("booking.errFull");
  if (isPriceChanged(err)) return t("booking.errPrice");
  if (isDuplicateBooking(err)) return t("booking.errDup");
  return null;
}
