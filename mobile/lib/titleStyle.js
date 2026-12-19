import { useSettings } from "../../src/settings-context";
import { FONT, useColors } from "./theme";

// крупный заголовок буквами в стиле цифр (.letter-title на сайте): в шрифте только А–Я и A–Z, остальным языкам — обычный
export function useTitleStyle() {
  const { lang } = useSettings();
  const c = useColors();
  const face = lang === "ru" || lang === "en" ? { fontFamily: "OshLetters", letterSpacing: 1.4 } : FONT.display;
  return { ...face, fontSize: 28, lineHeight: 34, color: c.accentDark };
}
