// @ts-check
// «до 10 человек» → 10: сколько гостей можно в одной заявке. Нет числа — null.
// То же в базе — group_limit в supabase/migrations/20261231100000_booking_rules.sql (совпадение проверяет db.test.mjs).
/** @param {string | null | undefined} text @returns {number | null} */
export const groupLimit = (text) => {
  const s = text || "";
  const m = /(\d{1,3})\s*(?:чел|мест|гост|peo|per|pax|guest)/i.exec(s) || /(?:до|up to|max)\D{0,3}(\d{1,3})/i.exec(s) || /(\d{1,3})\D*$/.exec(s);
  return Number(m?.[1]) || null;
};
