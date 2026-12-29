import { useSyncExternalStore } from "react";

// Компьютер: меню слева и столбцы вместо вкладок. Тот же порог — в agency.css («широкий экран»).
const QUERY = "(min-width: 1024px)";
const subscribe = (cb) => {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
export const useWide = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
