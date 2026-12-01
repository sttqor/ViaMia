import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { FadeIn, FadeOut, runOnJS, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { EASE_IN_OUT, EASE_OUT, spring } from "./motion";
import { isMinimized, onBump, onMinimize, setFlyTarget, setMinimized } from "./fly";
import { FONT, useColors } from "./theme";

const NAV_H = 62;
const PAD = 4;
const MAX_W = 402;
const MOVE = { duration: 280, easing: EASE_IN_OUT };
const LAYOUT = spring(320); // капсула сворачивается в кружок
const BUMP = spring(300);

// «приземление» полёта: кружок подпрыгивает, от него расходится кольцо (как на сайте)
function Bump({ children }) {
  const c = useColors();
  const s = useSharedValue(1);
  const ring = useSharedValue(0);
  useEffect(
    () =>
      onBump(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        s.set(withSequence(withTiming(1.25, { duration: 100, easing: EASE_OUT }), withTiming(1, BUMP)));
        ring.set(0);
        ring.set(withTiming(1, { duration: 500, easing: EASE_OUT }));
      }),
    [s, ring]
  );
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.value > 0 && ring.value < 1 ? 0.8 * (1 - ring.value) : 0, transform: [{ scale: 1 + 0.65 * ring.value }] }));
  return (
    <Animated.View style={[{ alignItems: "center", justifyContent: "center" }, scale]}>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: c.accent }, ringStyle]} />
      {children}
    </Animated.View>
  );
}

// нижняя панель как в iOS 26 (src/TabBar.jsx): стеклянная капсула, «линза» под выбранной вкладкой,
// линзу можно тянуть пальцем, повторный тап — наверх (tabPress → useScrollToTop), при прокрутке вниз
// сворачивается в кружок с текущей вкладкой (lib/fly.js tabScroll), «Маршрут» — цель «полёта».
// tabs: { [routeName]: { Icon, accent } }
export function TabBar({ state, descriptors, emitter, navigateToTab, navigation, tabs }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const dock = useWindowDimensions().width - 28; // место под капсулу: экран минус поля 14 + 14
  const [mini, setMini] = useState(isMinimized);
  const width = Math.min(dock, MAX_W);
  const n = state.routes.length;
  const slot = width ? (width - PAD * 2) / n : 0;
  const x = useSharedValue(0);
  const pressed = useSharedValue(0);
  const stretch = useSharedValue(1);
  const capW = useSharedValue(0);
  const capL = useSharedValue(0);
  const target = useRef(null);

  useEffect(() => onMinimize(setMini), []);
  // другая вкладка — панель снова целиком (на сайте прокрутка новой вкладки начинается сверху)
  useEffect(() => {
    setMinimized(false);
  }, [state.index]);
  useEffect(() => {
    if (!dock) return;
    const w = mini ? NAV_H : width;
    const l = mini ? 0 : (dock - width) / 2;
    if (!capW.value) {
      capW.set(w);
      capL.set(l);
    } else {
      capW.set(withTiming(w, LAYOUT));
      capL.set(withTiming(l, LAYOUT));
    }
  }, [mini, dock, width, capW, capL]);
  const capsule = useAnimatedStyle(() => ({ width: capW.value, marginLeft: capL.value }));

  // где кружок «Маршрута» (или свёрнутая панель) — туда летят миниатюры
  const measureTarget = () => setTimeout(() => target.current?.measureInWindow((tx, ty, w, h) => w && setFlyTarget({ x: tx + w / 2, y: ty + h / 2 })), 360);
  useEffect(() => {
    const id = measureTarget();
    return () => clearTimeout(id);
  }, [mini, dock]); // мерим после смены вида панели

  useEffect(() => {
    x.set(withTiming(state.index * slot, MOVE));
    stretch.set(withSequence(withTiming(1.12, { duration: 140, easing: EASE_OUT }), withTiming(1, { duration: 140, easing: EASE_IN_OUT })));
  }, [state.index, slot, x, stretch]);

  const go = (i) => {
    const route = state.routes[i];
    // expo-router 58 отдаёт в tabBar emitter и navigateToTab вместо navigation (с navigation.emit приложение падало)
    const event = (emitter || navigation).emit({ type: "tabPress", target: route.key, canPreventDefault: true });
    if (state.index !== i) Haptics.selectionAsync().catch(() => {});
    if (state.index === i || event.defaultPrevented) return;
    if (navigateToTab) navigateToTab(route.key);
    else navigation.navigate(route.name, route.params);
  };

  const clampIdx = (px) => {
    "worklet";
    return Math.max(0, Math.min(n - 1, Math.floor((px - PAD) / slot)));
  };
  const pan = Gesture.Pan()
    .enabled(!mini)
    .activeOffsetX([-8, 8])
    .onBegin(() => {
      pressed.set(withTiming(1, { duration: 150, easing: EASE_OUT }));
    })
    .onUpdate((e) => {
      x.set(Math.max(0, Math.min((n - 1) * slot, e.x - PAD - slot / 2)));
    })
    .onEnd((e) => {
      const i = clampIdx(e.x);
      x.set(withTiming(i * slot, MOVE));
      runOnJS(go)(i);
    })
    .onFinalize(() => {
      pressed.set(withTiming(0, { duration: 120, easing: EASE_OUT }));
    });

  const lens = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { scaleX: stretch.value }, { scale: 1 + pressed.value * 0.06 }],
    backgroundColor: pressed.value > 0.5 ? c.glassLens : c.hover,
  }));

  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 14, right: 14, bottom: Math.max(14, insets.bottom - 6), alignItems: "flex-start" }}>
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[{
            height: NAV_H,
            borderRadius: NAV_H / 2,
            overflow: "hidden",
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: c.dark ? "rgba(255,255,255,0.12)" : "rgba(30,38,56,0.08)",
            shadowColor: c.indigo,
            shadowOpacity: 0.14,
            shadowRadius: 17,
            shadowOffset: { width: 0, height: 10 },
            elevation: 10,
          }, capsule]}
        >
          <BlurView intensity={40} tint={c.dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: c.glass }]} />
          {mini ? (
            // свёрнуто: кружок с текущей вкладкой, тап — развернуть
            <Animated.View key="mini" entering={miniIn} exiting={miniOut} style={{ width: NAV_H, height: NAV_H }}>
              <Pressable onPress={() => setMinimized(false)} accessibilityRole="button" accessibilityLabel={descriptors[state.routes[state.index].key].options.title} style={({ pressed: p }) => ({ flex: 1, alignItems: "center", justifyContent: "center", transform: [{ scale: p ? 0.92 : 1 }] })}>
                <View ref={target} onLayout={measureTarget} collapsable={false}>
                  <Bump>{(() => { const Icon = tabs[state.routes[state.index].name]?.Icon; return Icon ? <Icon color={c.accent} size={24} strokeWidth={2.1} /> : null; })()}</Bump>
                </View>
              </Pressable>
            </Animated.View>
          ) : (
          <Animated.View key="full" entering={FadeIn.duration(180)} exiting={FadeOut.duration(180)} style={{ width, height: NAV_H }}>
          {slot > 0 && (
            <Animated.View style={[{ position: "absolute", top: PAD, bottom: PAD, left: PAD, width: slot, borderRadius: 999 }, lens]} />
          )}
          <View style={{ flex: 1, flexDirection: "row", paddingHorizontal: PAD }}>
            {state.routes.map((route, i) => {
              const { options } = descriptors[route.key];
              const tab = tabs[route.name] || {};
              const on = state.index === i;
              const color = on || tab.accent ? c.accent : c.ink;
              return (
                <Pressable
                  key={route.key}
                  onPress={() => go(i)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={options.title}
                  style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 2 }}
                >
                  {tab.accent ? (
                    <Bump>
                      <View ref={target} onLayout={measureTarget} collapsable={false} style={{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: c.accent, transform: [{ scale: on ? 1.08 : 1 }], shadowColor: c.accent, shadowOpacity: 0.42, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}>
                        <tab.Icon color={c.onDark} size={19} />
                      </View>
                    </Bump>
                  ) : (
                    tab.Icon && <tab.Icon color={color} size={22} />
                  )}
                  <Text numberOfLines={1} style={{ fontFamily: tab.accent ? FONT.heavy : FONT.bold, fontSize: 11, color }}>{options.title}</Text>
                </Pressable>
              );
            })}
          </View>
          </Animated.View>
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const miniIn = () => {
  "worklet";
  return { initialValues: { opacity: 0, transform: [{ scale: 0.6 }] }, animations: { opacity: withTiming(1, { duration: 180 }), transform: [{ scale: withTiming(1, { duration: 180 }) }] } };
};
const miniOut = () => {
  "worklet";
  return { initialValues: { opacity: 1, transform: [{ scale: 1 }] }, animations: { opacity: withTiming(0, { duration: 180 }), transform: [{ scale: withTiming(0.6, { duration: 180 }) }] } };
};

export const TABBAR_SPACE = NAV_H + 30; // отступ снизу у экранов, чтобы капсула не закрывала контент
