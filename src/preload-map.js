// код экрана карты — сразу в память: выйдет новая версия, старый файл пропадёт с сервера, а у открытой вкладки он уже есть
export const preloadMapScreen = () => import("./OshMap").catch(() => {});

// движок (~1 МБ) — заранее, пока человек на главной: карта потом открывается сразу. При экономии трафика и 2G — не качаем
export function preloadMap() {
  const net = navigator.connection;
  if (net?.saveData || /2g/.test(net?.effectiveType || "")) return;
  import("./useMapLibre").then((m) => m.loadEngine()).catch(() => {});
}
