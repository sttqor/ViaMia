import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TABBAR_SPACE } from "../TabBar";

// отступ снизу «над капсулой-навбаром + gap» — как calc(var(--nav-h) + …) на сайте.
// Капсула стоит на max(14, низ − 6) (lib/TabBar.js), её высота — TABBAR_SPACE − 30.
export function useAboveTabBar() {
  const insets = useSafeAreaInsets();
  const bar = Math.max(14, insets.bottom - 6) + TABBAR_SPACE - 30;
  return (gap) => bar + gap;
}
