// @ts-check
// Время начала из описания тура: пункт «Старт в 9:00 и 16:00» → ["09:00", "16:00"].
// shortcut: читаем из текста «Что посмотрим»; понадобятся места и расписание по дням — отдельная таблица.
/** @param {import("./types").Tour | null | undefined} tour @returns {string[]} */
export function startTimes(tour) {
  const line = (tour?.highlights || []).find((h) => /^\s*(старт|начало|start)/i.test(h) && /\d:\d\d/.test(h));
  const found = (line || "").match(/\b([01]?\d|2[0-3]):[0-5]\d\b/g) || [];
  return [...new Set(found.map((x) => x.padStart(5, "0")))];
}
