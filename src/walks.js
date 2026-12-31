// @ts-check
// Прогулки: 59 вшиты в код (selfTours.js, открываются без сети), правки и новые — таблица walks (Модерация → «Прогулки»).
// shortcut: своя страница /t/ID для Google — только у вшитых (scripts/tour-pages.mjs); новую прогулку со временем перенести в код

export const WALK_TEXTS = ["title", "type", "place", "meeting", "description", "highlights"];

/** @typedef {{ id: string, hidden: boolean, data: any }} WalkRow */
/** @param {any[]} base @param {WalkRow[] | null | undefined} rows @returns {any[]} */
export function mergeWalks(base, rows) {
  const by = new Map(base.map((w) => [w.id, w]));
  for (const { id, hidden, data } of rows || []) {
    if (hidden) {
      by.delete(id);
      continue;
    }
    const old = by.get(id);
    // у поля сменился русский текст — его переводы из locales/content уже не про то, localize() их не берёт
    const staleTexts = old ? WALK_TEXTS.filter((k) => JSON.stringify(old[k]) !== JSON.stringify(data[k])) : [];
    by.set(id, { ...data, id, selfGuided: true, price: 0, rating: null, reviews: null, staleTexts });
  }
  return [...by.values()];
}
