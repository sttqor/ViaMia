// @ts-check
// Места по дням: ответ базы tour_days → что показать в календаре брони (сайт и телефон). Тесты — src/seats.test.mjs.
// «2027-07-01 09:00»: 3 — самая большая компания, которую ещё возьмёт свободный гид. Дня в ответе нет — ограничений нет.
/** @typedef {Record<string, number> | null | undefined} Seats */
/** @typedef {{ text: string, off: boolean, locked: boolean }} DayNote */

const FEW = 3; // столько мест и меньше — пишем на самом дне

/** @param {Seats} seats @param {string} date @param {string | null | undefined} time */
export const seatsAt = (seats, date, time) => seats?.[`${date} ${time || ""}`] ?? Infinity;

// у тура несколько начал за день — день открыт, пока есть места хотя бы в одном
/** @param {Seats} seats @param {string} date @param {string[]} times */
export const seatsOn = (seats, date, times) => Math.max(...(times.length ? times : [null]).map((x) => seatsAt(seats, date, x)));

// день и время в форме: что выбрал человек, а пока не выбрал — первый свободный день начиная с завтра
/** @param {{ seats: Seats, dates: { key: string }[], times: string[], date?: string | null, time?: string | null }} form */
export function pickSlot({ seats, dates, times, date, time }) {
  const day = date || (dates.slice(1).find((d) => seatsOn(seats, d.key, times) > 0) || dates[1] || dates[0]).key;
  /** @param {string} x */
  const open = (x) => seatsAt(seats, day, x) > 0;
  const at = (time && open(time) ? time : times.find(open)) || time || times[0] || null;
  return { date: day, time: at, left: seatsAt(seats, day, at) };
}

// подпись на дне: «мест нет», «3 места» или ничего
/** @param {number} left @param {number} guests @param {{ t: (key: string) => string, plural: (key: string, n: number) => string }} words @returns {DayNote | null} */
export function dayNote(left, guests, { t, plural }) {
  if (left <= 0) return { text: t("booking.noSeats"), off: true, locked: true };
  return left <= FEW || left < guests ? { text: plural("pl.seats", left), off: false, locked: false } : null;
}

// строка под календарём про выбранный день; most — сколько гостей можно в пустой день
/** @param {number} left @param {number} most @param {{ t: (key: string, vars?: Record<string, string>) => string, plural: (key: string, n: number) => string }} words */
export function dayText(left, most, { t, plural }) {
  if (left <= 0) return t("booking.errFull");
  return left < most ? t("booking.seatsLeft", { seats: plural("pl.seats", left) }) : null;
}
