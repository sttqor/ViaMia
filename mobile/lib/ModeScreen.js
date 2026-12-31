import { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import Animated, { runOnJS, useAnimatedRef, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSettings } from "../../src/settings-context";
import { setMinimized, tabScroll } from "./fly";
import { EASE_OUT } from "./motion";
import { TABBAR_SPACE } from "./TabBar";
import { CityButton } from "./CityPick";
import { FONT, useColors } from "./theme";

// «Сам | С гидом» — две страницы рядом, листаются пальцем по экрану или нажатием на заголовок (src/components/ModeScreen.jsx).
// У каждой своя прокрутка; шапка общая и стоит там, где велит прокрутка той страницы, к которой едем:
// p — где мы между ними (0 — сам, 1 — с гидом), s = y0·(1−p) + y1·p. Разделы переключает только таб-бар.
const SWIPE = 0.2;
const FLICK = 500; // px/с
const EDGE = 24; // у края экрана — системный жест «назад»
// worklet: её зовёт жест на UI-потоке, обычная функция там роняет приложение целиком
const modeAt = (i) => {
  "worklet";
  return i ? "guided" : "self";
};

// Сверху всегда заголовок (ModeTitle), below(p) уезжает под него вместе со списком.
// noSwipe — высота полосы вверху страницы со своим жестом вбок (чипы)
export function ModeScreen({ ref, inset = 0, below, self, guided, noSwipe = 0, onScrollBeginDrag }) {
  const { travelMode, setTravelMode } = useSettings();
  const c = useColors();
  const reduce = useReducedMotion();
  const w = useWindowDimensions().width;
  const idx = travelMode === "guided" ? 1 : 0;
  const p = useSharedValue(idx);
  const from = useSharedValue(idx);
  const y0 = useSharedValue(0);
  const y1 = useSharedValue(0);
  const ref0 = useAnimatedRef();
  const ref1 = useAnimatedRef();
  const cur = useRef(idx);
  const ys = useRef([0, 0]);
  const [h, setH] = useState({ bar: 0, below: 0 });
  const headH = h.bar + h.below;

  useImperativeHandle(ref, () => ({ scrollTo: (o) => (cur.current ? ref1 : ref0).current?.scrollTo(o) }), [ref0, ref1]);

  useEffect(() => {
    if (cur.current === idx) return;
    cur.current = idx;
    setMinimized(false);
    p.set(withTiming(idx, { duration: reduce ? 0 : 340, easing: EASE_OUT }));
  }, [idx, p, reduce]);

  const onScroll = (i) => (e) => {
    const y = e.nativeEvent.contentOffset.y;
    ys.current[i] = y;
    (i ? y1 : y0).set(y);
    if (i === cur.current) tabScroll(e);
  };
  const measure = (k) => (e) => {
    const v = Math.round(e.nativeEvent.layout.height);
    setH((o) => (o[k] === v ? o : { ...o, [k]: v }));
  };

  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-12, 12])
        .failOffsetY([-12, 12]) // вертикально — это прокрутка списка
        .onTouchesDown((e, mgr) => {
          const t = e.allTouches[0];
          if (!t) return;
          const inPage = t.y - headH + (p.value < 0.5 ? y0.value : y1.value);
          const chips = t.y > h.bar && inPage >= 0 && inPage < noSwipe;
          if (t.x < EDGE || t.x > w - EDGE || chips) mgr.fail();
        })
        .onStart(() => from.set(p.value))
        .onUpdate((e) => {
          const raw = from.value - e.translationX / w;
          p.set(raw < 0 ? raw * 0.2 : raw > 1 ? 1 + (raw - 1) * 0.2 : raw); // у края — тянется туго
        })
        .onEnd((e) => {
          const gone = p.value - idx;
          let to = idx;
          if (gone > SWIPE || e.velocityX < -FLICK) to = 1;
          else if (gone < -SWIPE || e.velocityX > FLICK) to = 0;
          p.set(withTiming(to, { duration: 340, easing: EASE_OUT }));
          if (to !== idx) runOnJS(setTravelMode)(modeAt(to));
        }),
    [headH, h.bar, idx, noSwipe, w, p, from, y0, y1, setTravelMode]
  );

  const at = () => {
    "worklet";
    const k = Math.min(1, Math.max(0, p.value));
    return y0.value * (1 - k) + y1.value * k;
  };
  const page0 = useAnimatedStyle(() => ({ transform: [{ translateX: -p.value * w }] }));
  const page1 = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - p.value) * w }] }));
  const belowStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -at() }] }));

  const page = (i, pageRef, style, content) => (
    <Animated.View
      key={i}
      style={[{ position: "absolute", top: 0, bottom: 0, left: 0, width: w }, style]}
      importantForAccessibility={i === idx ? "auto" : "no-hide-descendants"}
      accessibilityElementsHidden={i !== idx}
    >
      <Animated.ScrollView
        ref={pageRef}
        onScroll={onScroll(i)}
        scrollEventThrottle={16}
        onScrollBeginDrag={onScrollBeginDrag}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingTop: headH, paddingBottom: TABBAR_SPACE + 16 }}
      >
        {content}
      </Animated.ScrollView>
    </Animated.View>
  );

  return (
    <GestureDetector gesture={swipe}>
      <View style={{ flex: 1, overflow: "hidden" }}>
        {page(0, ref0, page0, self)}
        {page(1, ref1, page1, guided)}
        {below && (
          <Animated.View pointerEvents="box-none" onLayout={measure("below")} style={[{ position: "absolute", top: h.bar, left: 0, right: 0 }, belowStyle]}>
            {below(p)}
          </Animated.View>
        )}
        <View onLayout={measure("bar")} style={{ position: "absolute", top: 0, left: 0, right: 0, paddingTop: inset + 8, paddingBottom: 4, paddingHorizontal: 16, backgroundColor: c.bg }}>
          <ModeTitle p={p} on={idx} onPick={(i) => setTravelMode(modeAt(i))} />
        </View>
      </View>
    </GestureDetector>
  );
}

// переключатель вверху: «Сам | С гидом», ползунок едет вслед за пальцем; рядом — город
function ModeTitle({ p, on, onPick }) {
  const { t } = useSettings();
  const c = useColors();
  const half = useSharedValue(0);
  const thumb = useAnimatedStyle(() => ({ width: half.value, transform: [{ translateX: Math.min(1, Math.max(0, p.value)) * half.value }] }));
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("mode.label")} style={{ flexShrink: 1, padding: 3, borderRadius: 999, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
        <View onLayout={(e) => half.set(e.nativeEvent.layout.width / 2)} style={{ flexDirection: "row" }}>
          <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, left: 0, borderRadius: 999, backgroundColor: c.solid }, thumb]} />
          {["mode.self", "mode.guided"].map((key, i) => (
            <Pressable key={key} onPress={() => onPick(i)} accessibilityRole="radio" accessibilityState={{ checked: i === on }} style={{ flex: 1, minWidth: 88, minHeight: 38, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" }}>
              <Text numberOfLines={1} style={{ ...FONT.heavy, fontSize: 13, color: i === on ? c.onSolid : c.muted }}>{t(key)}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <CityButton />
    </View>
  );
}

// шапка одной из двух страниц: обе на одном месте, видна та, что ближе
export function ModeHead({ p, i, children }) {
  const style = useAnimatedStyle(() => {
    const o = i - p.value;
    return { opacity: Math.max(0, 1 - Math.abs(o) * 1.7), transform: [{ translateY: o * 18 }, { scale: 1 - Math.min(1, Math.abs(o)) * 0.3 }] };
  });
  return <Animated.View style={[{ transformOrigin: "left center" }, i ? { position: "absolute", top: 0, left: 0, right: 0 } : null, style]}>{children}</Animated.View>;
}
