import { useEffect, useRef, useState } from "react";
import { avatarPath, clearAvatars, fetchMyBookings, fetchProfile, saveProfile } from "./api";
import { applyDelta, mergeBookings, mergeOnStart, sameList } from "./account-merge";
import { useAuth } from "./auth-context";
import { subscribeEvents } from "./booking/booking-api";
import { cleanSettings, mergeSettings, useSettings } from "./settings-context";

// Что и чьё последним записано в аккаунт. Переживает перезапуск: по этому видно, что удалили на другом устройстве
const BASE_KEY = "osh-sync-base-v1";
function readBase() {
  try {
    return JSON.parse(localStorage.getItem(BASE_KEY) || "null");
  } catch {
    return null;
  }
}
function loadBase(uid) {
  const b = readBase();
  return b?.uid === uid && Array.isArray(b.saved) && Array.isArray(b.route) ? b : null;
}
function storeBase(uid, lists) {
  try {
    if (uid) localStorage.setItem(BASE_KEY, JSON.stringify({ uid, saved: lists.saved, route: lists.route }));
    else localStorage.removeItem(BASE_KEY);
  } catch {
    /* хранилище недоступно — при следующем запуске списки просто сложатся */
  }
}

// Аккаунт — не косметика: избранное, маршрут, брони и настройки (язык, валюта, тема,
// уведомления, режим «сам/с гидом») уезжают в облако и возвращаются на любом устройстве.
//
// Вход: облачный профиль сливается с тем, что гость успел сделать на устройстве —
//   избранное и маршрут объединяются, брони — по коду (статус с сервера главнее),
//   настройки — что гость менял сам, перекрывает облако, остальное берётся из облака.
//   Результат сразу записывается обратно.
// Дальше: изменения уходят в профиль с задержкой 0,8 с.
// Выход: личное стирается с устройства — но только если слияние успело пройти
//   (вошли без сети и вышли — иначе стёрли бы то, чего больше нигде нет). Чьи данные на устройстве, помнит BASE_KEY:
//   вход отозвали, пока приложение было закрыто, или вошёл другой человек — чужое стирается до слияния.
export function useAccountSync({ byId, saved, setSaved, routeIds, setRouteIds, setBookings, onSignedOut, defaultRoute }) {
  const { user, ready } = useAuth();
  const settled = Boolean(user) || ready; // не сам ready: он сменился бы посреди слияния и оборвал его
  const { lang, currency, theme, notifs, travelMode, touched, applySynced, clearTouched } = useSettings();
  const [account, setAccount] = useState(null); // имя и контакт для подстановки в бронь
  const pulledFor = useRef(null); // чьи данные начали тянуть
  const readyFor = useRef(null); // чьи данные уже слиты — только после этого можно писать
  const [pullTry, setPullTry] = useState(0); // не загрузилось (нет сети) — пробуем снова
  // что лежит в аккаунте по нашим сведениям — от этого считаем свои добавления и удаления
  const base = useRef({ saved: [], route: [] });

  // свежие значения для async-слияния (без них в замыкании остались бы старые)
  const latest = useRef(null);
  const settings = { lang, currency, theme, notifs, travelMode };
  const settingsKey = JSON.stringify(settings);
  useEffect(() => {
    latest.current = { saved, routeIds, settings: JSON.parse(settingsKey), touched };
  }, [saved, routeIds, settingsKey, touched]);

  useEffect(() => {
    const uid = user?.id ?? null;
    const wipe = () => {
      storeBase(null);
      setAccount(null);
      setSaved(new Set());
      setRouteIds(defaultRoute);
      setBookings([]);
      clearTouched(); // настройки остаются на устройстве, но уже как «не менял сам»
      latest.current = { ...latest.current, saved: new Set(), routeIds: defaultRoute, touched: new Set() }; // слияние ниже не ждёт перерисовки
      onSignedOut?.();
    };

    if (!uid) {
      if (!settled) return; // вход ещё проверяется
      const owner = readyFor.current || readBase()?.uid;
      pulledFor.current = null;
      readyFor.current = null;
      if (owner) wipe();
      return;
    }
    if (pulledFor.current === uid) return;
    const owner = readyFor.current || readBase()?.uid;
    if (owner && owner !== uid) {
      readyFor.current = null;
      wipe();
    }
    pulledFor.current = uid;

    let cancelled = false;
    let retry = null;
    (async () => {
      try {
        const [profile, remote] = await Promise.all([fetchProfile(uid), fetchMyBookings(uid, byId)]);
        if (cancelled) return;
        const now = latest.current;
        const merged = mergeOnStart(loadBase(uid), { saved: [...now.saved], route: now.routeIds }, profile, defaultRoute);
        const mergedSettings = mergeSettings(profile?.settings, now.settings, now.touched);

        // имя и фото по умолчанию — из Google / Apple, пока человек не задал свои
        const meta = user.user_metadata || {};
        setAccount({
          name: profile?.name || meta.full_name || meta.name || "",
          contact: profile?.contact || "",
          avatar: profile?.avatar_url || meta.avatar_url || meta.picture || "",
        });
        setSaved(new Set(merged.saved));
        setRouteIds(merged.route);
        setBookings((prev) => mergeBookings(prev, remote));
        applySynced(mergedSettings);
        clearTouched();
        // пока не записали — в аккаунте лежит то, что прочитали
        base.current = { saved: profile?.saved || [], route: profile?.route || [] };
        storeBase(uid, base.current); // с этого места на устройстве данные аккаунта — помечаем, чьи, до записи в облако
        readyFor.current = uid; // слияние прошло — теперь можно писать в базу

        // гостевое сразу уезжает в облако, даже если на экране ничего не поменялось
        await saveProfile(uid, { ...merged, settings: mergedSettings });
        if (readyFor.current !== uid) return; // успели выйти
        base.current = merged;
        storeBase(uid, merged);
      } catch (err) {
        // не смогли прочитать — ничего не пишем, чтобы не затереть аккаунт пустотой
        console.warn("Не удалось загрузить данные аккаунта", err);
        // слияние не прошло — через 5 с ещё раз, иначе избранное и маршрут не попадут в аккаунт до перезахода
        if (!cancelled && readyFor.current !== uid) {
          pulledFor.current = null;
          retry = setTimeout(() => setPullTry((n) => n + 1), Math.min(60000, 5000 * 2 ** pullTry)); // 5, 10, 20 … 60 с
        }
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(retry);
      // прервали до конца слияния — следующий запуск эффекта должен попробовать снова
      if (readyFor.current !== uid) pulledFor.current = null;
    };
    // слияние — один раз на вход; остальные зависимости — стабильные сеттеры
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, settled, byId, pullTry]);

  // Агентство подтвердило / назначило гида / ответило — брони обновляются сразу (Supabase Realtime)
  useEffect(() => {
    const uid = user?.id;
    if (!uid) return;
    const refresh = () => {
      if (readyFor.current !== uid) return;
      fetchMyBookings(uid, byId)
        .then((remote) => setBookings((prev) => mergeBookings(prev, remote)))
        .catch(() => {});
    };
    refresh(); // пришёл свежий каталог — брони на новые туры теперь тоже найдутся
    return subscribeEvents(`sync-${uid}`, refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, byId]);

  // Изменения уходят в аккаунт с задержкой, чтобы не писать на каждый тап
  useEffect(() => {
    const uid = user?.id;
    if (!uid || readyFor.current !== uid) return;
    let cancelled = false;
    const id = setTimeout(async () => {
      try {
        // другое устройство могло успеть дописать — накладываем на свежий профиль только свои изменения
        const profile = await fetchProfile(uid);
        if (cancelled) return;
        const sent = { saved: [...saved], route: routeIds };
        const next = applyDelta(base.current, sent, profile);
        await saveProfile(uid, { saved: next.saved, route: next.route, settings: cleanSettings(JSON.parse(settingsKey)) });
        if (readyFor.current !== uid) return; // успели выйти
        // только после записи: при сбое своё добавление сочли бы удалённым на другом устройстве
        base.current = next;
        // пока писали, список могли поменять ещё раз — эти правки сохраняем
        const now = { saved: [...latest.current.saved], route: latest.current.routeIds };
        const shown = applyDelta(sent, now, next);
        if (!sameList(now.saved, shown.saved)) setSaved(new Set(shown.saved));
        if (!sameList(now.route, shown.route)) setRouteIds(shown.route);
        storeBase(uid, next);
      } catch (err) {
        console.warn("Не удалось сохранить данные в аккаунт", err);
      }
    }, 800);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, routeIds, settingsKey, user]);

  // контакты из брони запоминаются в аккаунте — в следующий раз не вводить заново
  function rememberContact({ name, contact }) {
    if (!user || readyFor.current !== user.id) return;
    setAccount((a) => ({ ...(a || {}), name, contact }));
    saveProfile(user.id, { name, contact }).catch((err) => console.warn("Не удалось запомнить контакт", err));
  }

  // экран «Изменить профиль»: имя и фото. Пишет сразу (не ждёт задержку), ошибку отдаёт экрану
  async function updateAccount({ name, avatar }) {
    if (!user || readyFor.current !== user.id) throw new Error("not_ready");
    await saveProfile(user.id, { name, avatar_url: avatar || null });
    clearAvatars(user.id, avatarPath(avatar)).catch(() => {}); // прежние фото больше не нужны
    setAccount((a) => ({ ...(a || {}), name, avatar }));
  }

  return { account, rememberContact, updateAccount };
}

