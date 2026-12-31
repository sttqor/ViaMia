// Переход между городами: козёл идёт по карте областей, пока грузится карта — как src/CityTravel.jsx.
// Рисунок и движение — общий src/city-travel.js: он пишет в узлы svg, здесь вместо них копия в памяти, её рисует react-native-svg.
import { memo, useEffect, useRef, useState } from "react";
import { BackHandler, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from "react-native-svg";
import { frameFor, startTravel } from "../../src/city-travel";
import { useContent } from "../../src/content-context";
import { useSettings } from "../../src/settings-context";
import { FONT, useColors } from "./theme";

const FRAME_MS = 32; // 30 кадров в секунду: каждый кадр — перерисовка react
const TAGS = { g: G, path: Path, circle: Circle, ellipse: Ellipse, text: SvgText };
// цвета козла — те же, что --gt-* в src/CityTravel.css
const GOAT = {
  light: { fur: "#8f5a38", dark: "#69402a", light: "#e9d2b4", horn: "#2f2a2b", ridge: "#75675f", land: "#ebdcc6", here: "#e3a98b" },
  dark: { fur: "#b57a50", dark: "#7d5236", light: "#ecd8bd", horn: "#e2d3bd", ridge: "#8d7c69", land: "#262f42", here: "#6b4334" },
};
const round = (v) => (typeof v === "number" ? +v.toFixed(2) : String(v).replace(/-?\d+\.\d+(e-?\d+)?|-?\d+e-?\d+/g, (n) => +(+n).toFixed(3)));

const doc = { createElementNS: (_ns, name) => node(name) };
function node(name) {
  const n = {
    name,
    ownerDocument: doc,
    attrs: {},
    style: {},
    children: [],
    textContent: null,
    setAttribute: (k, v) => (n.attrs[k] = round(v)),
    append: (x) => n.children.push(x),
    replaceChildren: () => (n.children = []),
  };
  return n;
}

function paint(c, nameSize) {
  const g = GOAT[c.dark ? "dark" : "light"];
  const land = { stroke: c.bg, strokeWidth: 1.6, strokeLinejoin: "round" };
  return {
    "": { ...land, fill: g.land },
    "is-on": { ...land, fill: g.here },
    "gt-fur": { fill: g.fur },
    "gt-dark": { fill: g.dark },
    "gt-light": { fill: g.light },
    "gt-horn": { fill: g.horn },
    "gt-ridge": { fill: g.ridge },
    "gt-ring": { fill: "none", stroke: g.ridge, strokeWidth: 3, strokeLinecap: "round" },
    "gt-eye": { fill: "#1e2638" },
    "gt-shadow": { fill: "#000", opacity: 0.22 },
    "gt-trail": { fill: "none", stroke: c.accent, strokeWidth: 2, strokeDasharray: "1 5", strokeLinecap: "round" },
    "gt-pin": { fill: c.accent, stroke: c.card, strokeWidth: 2 },
    "gt-name": { fill: c.ink, fontSize: nameSize, fontWeight: "700", fontFamily: "sans-serif" },
  };
}
// тяжёлые области перерисовываем, только когда сменилась подсветка
const Area = memo(function Area({ d, look }) {
  return <Path d={d} {...look} />;
});
function draw(n, i, looks) {
  if (n.style.display === "none") return null;
  const Tag = TAGS[n.name];
  const { class: cls, "text-anchor": textAnchor, ...rest } = n.attrs;
  if (n.name === "path" && cls === undefined) return null;
  if (cls === "" || cls === "is-on") return <Area key={i} d={rest.d} look={looks[cls]} />;
  if (n.name === "path" && !rest.d) return null; // ногу ещё не поставили
  return (
    <Tag key={i} {...rest} {...looks[cls]} {...(textAnchor && { textAnchor })}>
      {n.textContent ?? (n.children.length ? n.children.map((x, j) => draw(x, j, looks)) : null)}
    </Tag>
  );
}

// isReady() — карта нового города нарисована (или ждать нечего). Нажатие или «назад» — пропустить.
export function CityTravel({ from, to, isReady, onDone }) {
  const { t } = useSettings();
  const { cityName } = useContent();
  const c = useColors();
  const still = useReducedMotion();
  const [root] = useState(() => node("svg"));
  const [, setFrame] = useState(0);
  const live = useRef({ isReady, onDone });
  useEffect(() => {
    live.current = { isReady, onDone };
  });
  const [a, b] = [cityName(from.id), cityName(to.id)];
  useEffect(() => {
    let last = 0;
    const stop = startTravel(root, {
      from: { lat: from.lat, lng: from.lng, name: a },
      to: { lat: to.lat, lng: to.lng, name: b },
      isReady: () => live.current.isReady(),
      still,
      onDone: () => live.current.onDone(),
      onFrame: () => {
        const now = Date.now();
        if (now - last < FRAME_MS) return;
        last = now;
        setFrame(now);
      },
    });
    const back = BackHandler.addEventListener("hardwareBackPress", () => (live.current.onDone(), true));
    return () => (stop(), back.remove());
  }, [root, from.lat, from.lng, to.lat, to.lng, a, b, still]);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const frame = frameFor({ ...from, name: a }, { ...to, name: b }, width, height);
  const looks = paint(c, frame.name);
  return (
    <Pressable onPress={onDone} accessibilityLiveRegion="polite" accessibilityLabel={`${a} → ${b}. ${t("city.opening")}`} style={[StyleSheet.absoluteFill, { zIndex: 1500, elevation: 30, backgroundColor: c.bg }]}>
      <Svg width="100%" height="100%" viewBox={frame.viewBox}>{root.children.map((n, i) => draw(n, i, looks))}</Svg>
      <View style={{ position: "absolute", left: 16, right: 16, top: 24 + insets.top, alignItems: "center" }}>
        <Text style={{ ...FONT.heavy, fontSize: 22, lineHeight: 28, color: c.ink }}>{`${a} → ${b}`}</Text>
        <Text style={{ ...FONT.ui, fontSize: 13, color: c.ink }}>{t("city.opening")}</Text>
      </View>
      <Text style={{ ...FONT.ui, position: "absolute", left: 0, right: 0, bottom: 10 + insets.bottom, textAlign: "center", fontSize: 11, color: c.ink }}>© OpenStreetMap</Text>
    </Pressable>
  );
}
