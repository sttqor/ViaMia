import { View } from "react-native";
import { withTiming } from "react-native-reanimated";
import { useSettings } from "../../src/settings-context";
import { EnterText } from "./Enter";
import { spring } from "./motion";
import { FONT, useColors } from "./theme";

const MOVE = spring(320);
const titleIn = () => {
  "worklet";
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.7 }] },
    animations: { opacity: withTiming(1, MOVE), transform: [{ translateY: withTiming(0, MOVE) }, { scale: withTiming(1, MOVE) }] },
  };
};
const titleOut = () => {
  "worklet";
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
    animations: { opacity: withTiming(0, MOVE), transform: [{ translateY: withTiming(-14, MOVE) }, { scale: withTiming(0.7, MOVE) }] },
  };
};
// содержимое режима въезжает со стороны нажатой вкладки: 1 — справа, -1 — слева
export const modeIn = (dir) => () => {
  "worklet";
  return {
    initialValues: { opacity: 0, transform: [{ translateX: dir * 32 }] },
    animations: { opacity: withTiming(1, MOVE), transform: [{ translateX: withTiming(0, MOVE) }] },
  };
};

// крупный заголовок буквами в стиле цифр (.letter-title на сайте): в шрифте только А–Я и A–Z, остальным языкам — обычный
export function useTitleStyle() {
  const { lang } = useSettings();
  const c = useColors();
  const face = lang === "ru" || lang === "en" ? { fontFamily: "OshLetters", letterSpacing: 1.4 } : FONT.display;
  return { ...face, fontSize: 28, lineHeight: 34, color: c.accentDark, transformOrigin: "left center" };
}

// старый заголовок уменьшается и тает, новый вырастает на его месте (MorphTitle на сайте)
export function MorphTitle({ id, animated, style, children }) {
  const base = useTitleStyle();
  return (
    <View>
      <EnterText key={id} accessibilityRole="header" entering={animated ? titleIn : undefined} exiting={titleOut} style={[base, style]}>
        {children}
      </EnterText>
    </View>
  );
}
