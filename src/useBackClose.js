import { useEffect, useId, useRef } from "react";

// Окно поверх экрана (вход в брони, карточка места, SOS, маршрут) закрывается системной «назад».
// Открытие кладёт запись в history с тем же screen, что у экрана, — App такую «назад» пропускает.
// Возвращает close(): закрывать из интерфейса через него, чтобы история не расходилась.
// onClose может вернуть true — «назад» обработана, но окно осталось (навигатор → обзор маршрута).

// чья сейчас верхняя запись inner: одно окно закрылось, другое открылось в том же кадре
// (карточка места → маршрут) — новое забирает запись себе, старое её не снимает
let owner = null;

const pushInner = () => window.history.pushState({ screen: window.history.state?.screen ?? 0, inner: true }, "");

export function useBackClose(open, onClose) {
  const id = useId();
  const onCloseRef = useRef(onClose);
  const openRef = useRef(open);
  useEffect(() => {
    onCloseRef.current = onClose;
    openRef.current = open;
  });

  useEffect(() => {
    if (!open) return undefined;
    // запись уже есть (StrictMode, соседнее окно закрывается) — берём её, вторую не кладём
    if (!window.history.state?.inner) pushInner();
    owner = id;
    const onPop = () => {
      if (owner !== id) return;
      if (onCloseRef.current() === true) pushInner();
      else owner = null;
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // закрылось не через «назад» (вошли, нажали крестик) — убрать свою запись
      setTimeout(() => {
        if (openRef.current || owner !== id) return;
        owner = null;
        if (window.history.state?.inner) window.history.back();
      }, 0);
    };
  }, [open, id]);

  return () => (window.history.state?.inner ? window.history.back() : onCloseRef.current());
}
