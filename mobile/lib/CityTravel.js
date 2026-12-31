// Загрузка карты: козёл идёт по карте областей в новый город или стоит в том же — как src/CityTravel.jsx.
// Рисунок и движение — общий src/city-travel.js: он пишет в узлы svg, здесь вместо них копия в памяти, её рисует react-native-svg.
import { memo, useEffect, useRef, useState } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from "react-native-svg";
import { NAME_SIZE, startTravel, VIEW } from "../../src/city-travel";
import { useContent } from "../../src/content-context";
import { useSettings } from "../../src/settings-context";
import { FONT, RADIUS, useColors } from "./theme";

const STILL_MS = 250; // город тот же, карта открылась сразу — козёл не мелькает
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

function paint(c) {
  const g = GOAT[c.dark ? "dark" : "light"];
  const land = { stroke: c.card, strokeWidth: 1.6, strokeLinejoin: "round" };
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
    "gt-name": { fill: c.ink, fontSize: NAME_SIZE, fontWeight: "700", fontFamily: "sans-serif" },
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

// from — город, чью карту видели последней; isReady() — карта нового нарисована. Нажатие или «назад» — пропустить.
export function CityTravel({ from, to, isReady, onDone, bottom = 0 }) {
  const { t } = useSettings();
  const { cityName } = useContent();
  const c = useColors();
  const still = useReducedMotion();
  const [root] = useState(() => node("svg"));
  const [, setFrame] = useState(0);
  const moved = from.id !== to.id;
  const [visible, setVisible] = useState(moved);
  useEffect(() => {
    const id = setTimeout(() => setVisible(true), STILL_MS);
    return () => clearTimeout(id);
  }, []);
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
  const looks = paint(c);
  return (
    <Pressable onPress={onDone} accessibilityLiveRegion="polite" accessibilityLabel={`${moved ? `${a} → ${b}` : b}. ${t("city.opening")}`} style={[StyleSheet.absoluteFill, { zIndex: 1290, elevation: 30, alignItems: "center", justifyContent: "center", padding: 16, paddingBottom: bottom, backgroundColor: c.bg }]}>
      {visible && (
        <>
          <View style={{ width: "100%", maxWidth: 360, padding: 8, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
            <Svg width="100%" style={{ aspectRatio: VIEW[2] / VIEW[3] }} viewBox={VIEW.join(" ")}>{root.children.map((n, i) => draw(n, i, looks))}</Svg>
            <Text style={{ ...FONT.ui, textAlign: "center", fontSize: 11, color: c.muted }}>© OpenStreetMap</Text>
          </View>
          <Text style={{ ...FONT.heavy, marginTop: 16, fontSize: 22, lineHeight: 28, color: c.ink }}>{moved ? `${a} → ${b}` : b}</Text>
          <Text style={{ ...FONT.ui, fontSize: 13, color: c.ink }}>{t("city.opening")}</Text>
        </>
      )}
    </Pressable>
  );
}
