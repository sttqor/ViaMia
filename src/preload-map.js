// заранее, пока человек на главной: карта потом открывается сразу. При экономии трафика и 2G — не качаем
export function preloadMap() {
  const net = navigator.connection;
  if (net?.saveData || /2g/.test(net?.effectiveType || "")) return;
  import("./useMapLibre").then((m) => m.loadEngine()).catch(() => {});
}
