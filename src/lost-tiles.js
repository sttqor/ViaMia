// Связь моргнула — кусок карты не пришёл, а maplibre его больше не просит: на карте навсегда пустое место.
// Ждём, пока сеть оживёт, и просим только пропавшие. Сервер ответил ошибкой («404», «503») — дело не в связи, не повторяем.
const CHECK_MS = 5000;

export function watchLostTiles(map, source, isAlive, every = CHECK_MS) {
  let lost = [];
  let timer = null;
  let removed = false;
  const check = async () => {
    const alive = await isAlive();
    timer = null;
    if (removed) return;
    if (!alive) return wait();
    const tiles = lost;
    lost = [];
    // стиль как раз меняется (тема, язык) — новый запросит всё сам
    if (map.getSource(source)) map.refreshTiles(source, tiles);
  };
  const wait = () => void (timer ??= setTimeout(check, every));
  map.on("error", (e) => {
    if (e.sourceId !== source || !e.tile || /^\d+$/.test(e.error?.message)) return;
    const { x, y, z } = e.tile.tileID.canonical;
    lost = [...lost, { x, y, z }];
    wait();
  });
  map.on("remove", () => {
    removed = true;
    clearTimeout(timer);
  });
}
