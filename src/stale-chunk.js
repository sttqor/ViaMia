// После выкладки новой версии у открытой вкладки старые куски кода (карта, кабинет) с сервера пропадают:
// импорт падает, хотя сеть есть. Лечится перезагрузкой — но уже с новой версией приложения.
const KEY = "osh-chunk-reload";
const AGAIN_MS = 60_000; // упало снова сразу после перезагрузки — дело не в версии, показываем ошибку
const SW_WAIT_MS = 8_000;
const REOPEN = "osh-reopen"; // какую вкладку открыть после своей перезагрузки

export const isStaleChunk = (error) => /dynamically imported module|Loading chunk|Importing a module script|Unable to preload CSS/i.test(String(error?.message));

// можно ли перезагрузить без спроса: сеть есть и только что этого не делали
export function claimReload(now = Date.now()) {
  if (navigator.onLine === false) return false;
  try {
    if (now - Number(sessionStorage.getItem(KEY) || 0) < AGAIN_MS) return false;
    sessionStorage.setItem(KEY, String(now));
    return true;
  } catch {
    return false; // хранилище закрыто — без отметки возможен круг перезагрузок
  }
}

// Пропавший кусок — поломка, только если сеть есть, страницу уже перезагрузили, а куска всё равно нет.
// Слабая сеть в горах и старая вкладка — не поломка: отчёт о них чинить нечем.
export async function isBrokenDeploy(now = Date.now()) {
  try {
    if (now - Number(sessionStorage.getItem(KEY) || 0) >= AGAIN_MS) return false;
    return (await fetch("/", { method: "HEAD", cache: "no-store" })).ok;
  } catch {
    return false;
  }
}

// Вышла новая версия: воркер уже сменился, а на экране ещё старая страница из кэша. Если человек ничего
// не успел нажать — сразу показываем новую; иначе не мешаем, она откроется в следующий раз.
export function reloadOnUpdate(sw = navigator.serviceWorker, reload = () => window.location.reload()) {
  if (!sw?.controller) return; // первый заход: страница и так свежая
  sw.addEventListener("controllerchange", () => navigator.userActivation?.hasBeenActive === false && reload(), { once: true });
}

// человек нажал «Карта», а страница перезагрузилась — открываем карту, а не главную
export function takeReopen() {
  try {
    const tab = sessionStorage.getItem(REOPEN);
    sessionStorage.removeItem(REOPEN);
    return tab;
  } catch {
    return null;
  }
}

// сначала ждём новый сервис-воркер: старый отдал бы из кэша ту же старую страницу
export async function reloadFresh(tab) {
  try {
    if (tab) sessionStorage.setItem(REOPEN, tab);
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update();
    const sw = reg?.installing || reg?.waiting;
    if (sw) {
      await Promise.race([
        new Promise((done) => sw.addEventListener("statechange", () => sw.state === "activated" && done())),
        new Promise((done) => setTimeout(done, SW_WAIT_MS)),
      ]);
    }
  } catch {
    // нет воркера или связи с ним — просто перезагружаем
  }
  window.location.reload();
}
