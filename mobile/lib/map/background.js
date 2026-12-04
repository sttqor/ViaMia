// GPS навигатора, который не останавливается, когда приложение свёрнуто или экран погас.
// Android — служба с уведомлением «ViaMia ведёт по маршруту» (разрешение «всегда» не нужно),
// iOS — фоновый режим location, синяя плашка в строке состояния (хватает «при использовании»).
// Задачу объявляем при загрузке модуля: TaskManager требует это до первого рендера (импорт в mobile/index.js).
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { watchPosition } from "./position";

const NAV_TASK = "viamia-nav-location";
const listeners = new Set();

TaskManager.defineTask(NAV_TASK, ({ data, error }) => {
  const list = data?.locations;
  if (error || !list?.length) return;
  const pos = list[list.length - 1];
  for (const fn of listeners) fn(pos);
});

async function stopTask() {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(NAV_TASK)) await Location.stopLocationUpdatesAsync(NAV_TASK);
  } catch {
    /* задачи нет — нечего останавливать */
  }
}

// как watchPosition, но и в фоне; text = { title, body } для уведомления android; вернёт «перестать»
export function watchNavPosition(onFix, onError, { mode, text }) {
  let off = false;
  let fallback = null;
  const fn = (pos) => !off && onFix([pos.coords.longitude, pos.coords.latitude], pos.coords.heading, pos.coords.speed);

  (async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) throw new Error("denied");
    if (off) return;
    listeners.add(fn);
    try {
      await Location.startLocationUpdatesAsync(NAV_TASK, {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 1000,
        distanceInterval: 0,
        activityType: mode === "car" ? Location.LocationActivityType.AutomotiveNavigation : Location.LocationActivityType.OtherNavigation,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        foregroundService: { notificationTitle: text.title, notificationBody: text.body, notificationColor: "#D4532B", killServiceOnDestroy: true },
      });
      if (off) stopTask();
    } catch {
      // фоновый режим недоступен (Expo Go, старая сборка) — ведём хотя бы пока приложение открыто
      listeners.delete(fn);
      if (!off) fallback = watchPosition(onFix, onError);
    }
  })().catch(() => !off && onError?.());

  return () => {
    off = true;
    listeners.delete(fn);
    fallback?.();
    if (listeners.size === 0) stopTask();
  };
}
