import { useCallback, useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { useAuth } from "../../src/auth-context";
import { useSettings } from "../../src/settings-context";
import { useStore } from "./store";
import { onTokenChange, pushPermission, subscribePush, ticketFromUrl, unsubscribePush, urlFromResponse } from "./push";

// Как src/PushSync.jsx на сайте: есть вход, «уведомления о турах» включены и разрешение дано — токен
// телефона в аккаунте; выключили — убираем. Разрешение спрашивает переключатель в профиле.
// Плюс: нажали на уведомление — открываем билет (когда бронь уже подтянулась из базы).
export function PushSync() {
  const { user } = useAuth();
  const { notifs, lang } = useSettings();
  const { bookings } = useStore();
  const uid = user?.id;
  const [tick, setTick] = useState(0);
  const bump = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!uid) return;
    let off = false;
    (async () => {
      if ((await pushPermission()) !== "granted" || off) return;
      await (notifs ? subscribePush(lang) : unsubscribePush());
    })().catch(() => {
      /* нет сети — попробуем при следующем запуске */
    });
    return () => {
      off = true;
    };
  }, [uid, notifs, lang, tick]);

  useEffect(() => onTokenChange(bump), [bump]);

  // нажатие: и когда приложение было закрыто (последний ответ), и когда открыто
  const last = Notifications.useLastNotificationResponse();
  const opened = useRef(null); // какое нажатие уже обработали
  useEffect(() => {
    const id = last?.notification?.request?.identifier;
    const code = ticketFromUrl(urlFromResponse(last));
    // бронь ещё не подтянулась из базы — эффект повторится, когда изменится bookings
    if (!id || opened.current === id || !code || !bookings.some((b) => b.code === code)) return;
    opened.current = id;
    router.push(`/ticket/${encodeURIComponent(code)}`);
  }, [last, bookings]);

  return null;
}
