// «Полёт в маршрут» и сворачивание таб-бара — общие сигналы между экранами, FlyLayer и TabBar
// (на сайте — события window: osh:fly-route, osh:route-bump и useMinimizeOnScroll).
const listeners = { fly: new Set(), bump: new Set(), min: new Set() };
const on = (kind) => (fn) => (listeners[kind].add(fn), () => listeners[kind].delete(fn));
const emit = (kind, v) => listeners[kind].forEach((fn) => fn(v));

// ── полёт: from — точка нажатия {x, y} в окне (nativeEvent.pageX/pageY), image — фото тура, delay — секунды
export const flyToRoute = ({ from, image, delay = 0 }) => from && emit("fly", { from, image: image || null, delay });
export const onFly = on("fly");
export const routeBump = () => emit("bump");
export const onBump = on("bump");

// куда лететь: центр кружка «Маршрута» (или свёрнутой панели) — его сообщает TabBar
let target = null;
export const setFlyTarget = (pt) => (target = pt);
export const flyTarget = () => target;

// ── сворачивание при прокрутке вниз, разворот при прокрутке вверх (как useMinimizeOnScroll)
let minimized = false;
let lastY = 0;
export const isMinimized = () => minimized;
export const onMinimize = on("min");
export function setMinimized(v) {
  if (v === minimized) return;
  minimized = v;
  emit("min", v);
}
// onScroll для ScrollView вкладок; scrollEventThrottle={16}
export function tabScroll(e) {
  const y = e.nativeEvent.contentOffset.y;
  const dy = y - lastY;
  if (y < 24) {
    setMinimized(false);
    lastY = y;
  } else if (dy > 12) {
    setMinimized(true);
    lastY = y;
  } else if (dy < -12) {
    setMinimized(false);
    lastY = y;
  }
}
