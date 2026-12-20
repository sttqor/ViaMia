import { useSettings } from "../../src/settings-context";
import { FONT, useColors } from "./theme";

// крупный заголовок шрифтом «Этно» (.letter-title на сайте): в шрифте только А–Я, A–Z и Ө Ү Ң, остальным языкам — обычный
export function useTitleStyle() {
  const { lang } = useSettings();
  const c = useColors();
  const face = ["ru", "en", "ky"].includes(lang) ? { fontFamily: "Etno", letterSpacing: 1.4 } : FONT.display;
  return { ...face, fontSize: 28, lineHeight: 34, color: c.accentDark };
}
