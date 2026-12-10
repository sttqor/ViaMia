import { useEffect } from "react";
import { Text } from "react-native";
import { withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EASE_OUT } from "./motion";
import { TABBAR_SPACE } from "./TabBar";
import { FONT, useColors } from "./theme";
import { EnterView } from "./Enter";

const T = { duration: 200, easing: EASE_OUT };
const toastIn = () => {
  "worklet";
  return { initialValues: { opacity: 0, transform: [{ translateY: 12 }] }, animations: { opacity: withTiming(1, T), transform: [{ translateY: withTiming(0, T) }] } };
};
const toastOut = () => {
  "worklet";
  return { initialValues: { opacity: 1, transform: [{ translateY: 0 }] }, animations: { opacity: withTiming(0, T), transform: [{ translateY: withTiming(8, T) }] } };
};

// плашка над нижним меню — как src/Toast.jsx. Ставить последним ребёнком корня экрана (поверх всего).
// children — строка или <Text>; onHide зовётся через ms.
export function Toast({ show, onHide, ms = 2400, children }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!show) return;
    const id = setTimeout(onHide, ms);
    return () => clearTimeout(id);
  }, [show, onHide, ms]);
  if (!show) return null;
  return (
    <EnterView
      entering={toastIn}
      exiting={toastOut}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      pointerEvents="box-none"
      style={{ position: "absolute", left: 14, right: 14, bottom: insets.bottom + TABBAR_SPACE, zIndex: 1500, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.toast }}
    >
      {typeof children === "string" ? <Text style={{ ...FONT.bold, fontSize: 13, color: c.onDark, textAlign: "center" }}>{children}</Text> : children}
    </EnterView>
  );
}
