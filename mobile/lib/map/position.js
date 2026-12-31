import * as Location from "expo-location";

// текущее местоположение [lng, lat] или null — как getPosition в src/routing.js (там — браузерный navigator.geolocation)
export async function getPosition(timeout = 8000) {
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return null;
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise((resolve) => setTimeout(() => resolve(null), timeout)),
    ]);
    return pos ? [pos.coords.longitude, pos.coords.latitude] : null;
  } catch {
    return null;
  }
}

// где человек, если он уже разрешал геолокацию; сами не спрашиваем (как knownPosition в src/routing.js)
export async function knownPosition() {
  try {
    const { granted } = await Location.getForegroundPermissionsAsync();
    const pos = granted ? await Location.getLastKnownPositionAsync() : null;
    return pos ? [pos.coords.longitude, pos.coords.latitude] : null;
  } catch {
    return null;
  }
}

// следить за положением; onFix(p, heading, speed), onError(); вернёт функцию «перестать»
export function watchPosition(onFix, onError, opts = {}) {
  let sub = null;
  let off = false;
  (async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) throw new Error("denied");
    sub = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0, ...opts },
      (pos) => onFix([pos.coords.longitude, pos.coords.latitude], pos.coords.heading, pos.coords.speed),
    );
    if (off) sub.remove();
  })().catch(() => !off && onError?.());
  return () => {
    off = true;
    sub?.remove();
  };
}
