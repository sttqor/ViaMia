import { useColorScheme } from "react-native";
import { useSettings } from "../../src/settings-context";

// значения — из design/tokens.css и :root[data-theme="dark"] в src/index.css
const LIGHT = {
  accent: "#C0461F", accentHover: "#A93C1A", ink: "#1E2638", gold: "#E9B44C", bg: "#FAF6F0",
  bg2: "#F1E9DD", line: "#E8E0D4", muted: "#6B6459", card: "#FFFFFF", success: "#1F6B45",
  successBg: "#E8F3EC", solid: "#1E2638", onSolid: "#FFFFFF", indigo: "#1E2638",
  glass: "rgba(255,255,255,0.82)", glassLens: "rgba(255,255,255,0.55)", hover: "rgba(30,38,56,0.07)",
  bgWarm: "#FDF9F6", // --bg-warm: фон под орнаментом
  cardShadow: "0 1px 2px rgba(0,0,0,0.04), 0 8px 24px rgba(60,45,30,0.07)", // --shadow-card
  fill: "rgba(120,110,95,0.12)", // серая заливка кнопок и полей, как в iOS
  shadow: "#3C2D1E", // тень карточек (мягкая, без рамки)
  accentGlow: "#FBEEE8", accentDark: "#B8431F", inkSoft: "#3A3F4D", muted2: "#9A9184",
  accentDeep: "#B8431F", // --terracotta-deep: в тёмной теме не светлеет
  onDark: "#FFFFFF", toast: "rgba(20,15,12,0.86)", // текст на тёмном и фон тоста — одинаковые в обеих темах (.toast-note)
  danger: "#C8102E", // SOS
  indigoDark: "#141a28", // код билета
  indigoSoft: "#2f3754", // второй цвет тёмных карточек (фраза дня)
  // небо в карточке погоды (как градиенты в src/HomeBlocks.css): день, ночь
  skyDay: ["#fff7ef", "#fbe3d3", "#f6c9ae"], skyNight: ["#2a3350", "#1E2638", "#141a28"],
};
const DARK = {
  ...LIGHT, ink: "#ede7dd", bg: "#12161f", bg2: "#232a38", line: "#2d3546", muted: "#a59d90",
  card: "#1a202c", success: "#6fcf97", successBg: "#1b3326", solid: "#3a4560",
  glass: "rgba(28,34,47,0.8)", glassLens: "rgba(255,255,255,0.1)", hover: "rgba(255,255,255,0.08)", dark: true,
  bgWarm: "#12161f", cardShadow: "0 1px 2px rgba(0,0,0,0.3), 0 8px 24px rgba(0,0,0,0.25)",
  fill: "rgba(255,255,255,0.10)", shadow: "#000000",
  accentGlow: "#3b2520", accentDark: "#f2906a", inkSoft: "#cdc6ba", muted2: "#7f786c",
  skyDay: ["#2b2420", "#3a2a22", "#4a2e21"],
};

export const RADIUS = { btn: 14, card: 22, chip: 999 };
// карточка без рамки, с мягкой тенью — .card на сайте
export const cardBox = (c) => ({ borderRadius: RADIUS.card, backgroundColor: c.card, boxShadow: c.cardShadow });
export const H = { btn: 48, chip: 36, iconBtn: 44 };
// системный шрифт: SF Pro на iPhone, Roboto на android; вес задаёт начертание (в стилях — ...FONT.x)
export const FONT = {
  ui: { fontWeight: "400" }, bold: { fontWeight: "600" }, heavy: { fontWeight: "700" }, display: { fontWeight: "700", letterSpacing: 0.3 },
};

export function useColors() {
  const { theme } = useSettings();
  const system = useColorScheme();
  return (theme === "system" ? system : theme) === "dark" ? DARK : LIGHT;
}
