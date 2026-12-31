// @ts-check
// Слияние данных аккаунта (useAccountSync): чистые функции, тесты — account-merge.test.mjs.

/** @param {unknown[]} a @param {unknown[]} b */
export const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// прогулку убрали из приложения (31.12): чистим и на устройстве, иначе старый стартовый маршрут сойдёт за свой
/** @param {string[] | null | undefined} ids */
export const dropRemoved = (ids) => (ids || []).filter((id) => id !== "self-jayma");

// свои добавления и удаления (local против base) поверх того, что сейчас в аккаунте
/** @param {import("./types").Lists} base @param {import("./types").Lists} local @param {Partial<import("./types").Lists> | null | undefined} profile @returns {import("./types").Lists} */
export function applyDelta(base, local, profile) {
  if (!profile) return local; // профиля ещё нет — записываем своё как есть
  const server = { saved: profile.saved || [], route: profile.route || [] };
  const pick = (/** @type {"saved" | "route"} */ key) => {
    const added = local[key].filter((x) => !base[key].includes(x));
    const removed = base[key].filter((x) => !local[key].includes(x));
    // своё оставляем, если добавили здесь или оно ещё есть в аккаунте (удалили на другом устройстве — убираем);
    // свой порядок главнее, чужое дописываем в конец
    const kept = local[key].filter((x) => added.includes(x) || server[key].includes(x));
    const fromServer = server[key].filter((x) => !removed.includes(x) && !kept.includes(x));
    return [...kept, ...fromServer];
  };
  return { saved: pick("saved"), route: pick("route") };
}

// маршрут не трогали — берём свой из аккаунта, иначе — свой + чего не хватает из аккаунта
/** @param {string[] | null | undefined} serverRoute @param {string[] | null | undefined} localRoute @param {string[]} defaultRoute */
export function mergeRoute(serverRoute, localRoute, defaultRoute) {
  const local = localRoute || [];
  const server = serverRoute || [];
  if (server.length === 0) return local;
  const untouched = local.length === defaultRoute.length && local.every((id, i) => id === defaultRoute[i]);
  if (untouched) return server;
  return [...local, ...server.filter((id) => !local.includes(id))];
}

// запуск приложения или вход. base — что этот аккаунт записал с этого устройства в прошлый раз:
// есть — переносим только изменения (удалённое на другом устройстве не возвращается); нет (первый вход) — складываем
/** @param {import("./types").Lists | null | undefined} base @param {import("./types").Lists} local @param {Partial<import("./types").Lists> | null | undefined} profile @param {string[]} defaultRoute @returns {import("./types").Lists} */
export function mergeOnStart(base, local, profile, defaultRoute) {
  if (base) return applyDelta(base, local, profile);
  return {
    saved: [...new Set([...(profile?.saved || []), ...local.saved])],
    route: mergeRoute(profile?.route, local.route, defaultRoute),
  };
}

// после отмены: бронь из базы остаётся в истории «Отменено» (сервер её тоже вернёт), не дошедшая до базы — убирается
/** @param {import("./types").Booking[]} list @param {import("./types").Booking} entry @returns {import("./types").Booking[]} */
export const cancelLocal = (list, entry) =>
  entry.synced
    ? list.map((x) => (x.code === entry.code ? { ...x, status: "cancelled" } : x))
    : list.filter((x) => x.code !== entry.code);

// брони по коду: статус с сервера главнее, тура нет нигде — показать нечего
/** @param {import("./types").Booking[] | null | undefined} local @param {import("./types").Booking[]} remote @returns {import("./types").Booking[]} */
export function mergeBookings(local, remote) {
  const byCode = new Map((local || []).map((b) => [b.code, b]));
  for (const r of remote) {
    const prev = byCode.get(r.code);
    const exp = r.exp || prev?.exp;
    if (!exp) continue;
    byCode.set(r.code, { ...prev, ...r, exp });
  }
  return [...byCode.values()].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}
