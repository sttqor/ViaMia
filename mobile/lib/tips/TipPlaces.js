// «Советы» в телефоне 1-в-1 с src/TipsParts.jsx: стол / мечеть / базар смахиваются по кругу,
// предмет по нажатию вылетает в центр, растёт и крутится пальцем на 360°, снизу — совет.
// Рисунки, поворот и цифры сцены — общие (src/table-models.jsx, src/tips-rotation.js, src/tips-scene.js).
import { memo, useContext, useEffect, useMemo, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import Svg, { Ellipse, G, Path, Rect, Text as SvgText } from "react-native-svg";
import Animated, { Easing, runOnJS, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSettings } from "../../../src/settings-context";
import { TIP_PLACES, TIPS } from "../../../src/tips-data";
import { TableModel } from "../../../src/table-models";
import { Q0, qTurn } from "../../../src/quat";
import { useRotation } from "../../../src/tips-rotation";
import { BACKDROP, BIG, CARD_VIEW, FLICK, FOCUS, HIT_R, ITEMS, SCENE_H, SCENE_W, SWIPE, TURN, tagWidth } from "../../../src/tips-scene";
import { ArtClasses, artBase, useArtClasses } from "./art";
import { FONT, useColors } from "../theme";
import { EASE_OUT, spring } from "../motion";
import { EnterView } from "../Enter";

const FLY = spring(600); // { type: "spring", bounce: 0, duration: 0.6 }
const FADE = { duration: 300, easing: EASE_OUT }; // как у motion по умолчанию для прозрачности
const CSS_EASE = { duration: 250, easing: Easing.bezier(0.25, 0.1, 0.25, 1) }; // transition: 0.25s ease
const N = TIP_PLACES.length;
const tipById = (id) => TIPS.find((x) => x.id === id);
const wrap = (i) => {
  "worklet";
  return ((i % N) + N) % N;
};

// где сцена i относительно центра: 0 — в центре, 1 — справа, -1 — слева
const offsetOf = (i, pos) => {
  "worklet";
  const off = wrap(i - pos);
  return off >= N / 2 ? off - N : off;
};

const AnimatedG = Animated.createAnimatedComponent(G);

// линии открытого предмета делим на его увеличение — на экране они той же толщины, что на столе
// (на сайте это делает vector-effect: non-scaling-stroke)
const thinner = (cls, k) => Object.fromEntries(Object.entries(cls).map(([name, v]) => [name, v.strokeWidth ? { ...v, strokeWidth: v.strokeWidth * k } : v]));

const SHAPES = { rect: Rect, ellipse: Ellipse, path: Path };
// фон сцены: юрта, мечеть, базар изнутри
export const Backdrop = memo(function Backdrop({ id, cls }) {
  return BACKDROP[id].map(([tag, k, attrs], i) => {
    const El = SHAPES[tag];
    return <El key={i} {...cls[k]} {...attrs} />;
  });
});

// предмет на сцене: сдвиг и прозрачность — снаружи, рост — внутри (центр роста в самом предмете), подпись не растёт
const Item = memo(function Item({ it, on, hidden, pressed, q, c }) {
  const { x, y, sx, sy, label: dy } = ITEMS[it.id];
  const big = BIG[it.id];
  const p = useSharedValue(0);
  const o = useSharedValue(1);
  const lo = useSharedValue(1);
  const tap = useSharedValue(1);
  useEffect(() => {
    p.set(withTiming(on ? 1 : 0, FLY));
    o.set(withTiming(hidden ? 0 : 1, FLY));
    lo.set(withTiming(on ? 0 : 1, FADE));
  }, [on, hidden, p, o, lo]);
  useEffect(() => {
    tap.set(withTiming(pressed ? 0.95 : 1, FLY));
  }, [pressed, tap]);
  const move = useAnimatedProps(() => ({
    matrix: [1, 0, 0, 1, x + (FOCUS.x - x) * p.value, y + (FOCUS.y - y) * p.value],
    opacity: o.value,
  }));
  const grow = useAnimatedProps(() => {
    const kx = (sx + (big - sx) * p.value) * tap.value;
    const ky = (sy + (big - sy) * p.value) * tap.value;
    return { matrix: [kx, 0, 0, ky, 0, 0] };
  });
  const label = useAnimatedProps(() => ({ opacity: lo.value }));
  const cls = useContext(ArtClasses);
  const k = 1 / (on ? big : sx);
  const own = useMemo(() => thinner(cls, k), [cls, k]);
  const base = artBase(c);
  return (
    <AnimatedG animatedProps={move} transform={on ? `translate(${FOCUS.x} ${FOCUS.y})` : `translate(${x} ${y})`}>
      <AnimatedG animatedProps={grow} transform={on ? `scale(${big})` : `scale(${sx} ${sy})`}>
        <G {...base} strokeWidth={base.strokeWidth * k}>
          <ArtClasses.Provider value={own}>
            <TableModel id={it.id} q={q} />
          </ArtClasses.Provider>
        </G>
      </AnimatedG>
      <AnimatedG animatedProps={label}>
        <Rect x={-tagWidth(it.word) / 2} y={dy - 11} width={tagWidth(it.word)} height={15} rx={7.5} fill={c.card} opacity={0.94} />
        <SvgText y={dy} textAnchor="middle" fontWeight="700" fontSize={10.5} fill={c.ink}>
          {it.word}
        </SvgText>
      </AnimatedG>
    </AnimatedG>
  );
});

const CARD_H = Number(CARD_VIEW.split(" ")[3]);
// неподвижная сцена (карточка «Советы» на главной)
export function SceneArt({ place, width }) {
  const c = useColors();
  const cls = useArtClasses();
  return (
    <ArtClasses.Provider value={cls}>
      <Svg width={width} height={(width * CARD_H) / SCENE_W} viewBox={CARD_VIEW} style={{ borderRadius: 14, overflow: "hidden" }}>
        <Backdrop id={place.id} cls={cls} />
        {place.items.map((it) => (
          <Item key={it.id} it={it} c={c} q={Q0} />
        ))}
      </Svg>
    </ArtClasses.Provider>
  );
}

// совет снизу: появляется после того, как ушла подсказка (как AnimatePresence mode="wait")
const tipIn = () => {
  "worklet";
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 28 }] },
    animations: { opacity: withDelay(380, withTiming(1, FLY)), transform: [{ translateY: withDelay(380, withTiming(0, FLY)) }] },
  };
};
const tipOut = () => {
  "worklet";
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
    animations: { opacity: withTiming(0, FLY), transform: [{ translateY: withTiming(12, FLY) }] },
  };
};
const hintIn = () => {
  "worklet";
  return { initialValues: { opacity: 0 }, animations: { opacity: withDelay(600, withTiming(1, FADE)) } };
};
const hintOut = () => {
  "worklet";
  return { initialValues: { opacity: 1 }, animations: { opacity: withTiming(0, FADE) } };
};

// i, pos, w — место сцены в кольце (см. Slot)
function Place({ place, width, cls, onFocus, i, pos, w }) {
  const { t, loc } = useSettings();
  const c = useColors();
  const reduce = useReducedMotion();
  const [sel, setSel] = useState(null);
  const [pressed, setPressed] = useState(null);
  const { q, cur, put, stop, spin, coast, home } = useRotation();
  const [touched, setTouched] = useState(false); // первая подсказка — без анимации (initial={false})
  const item = place.items.find((x) => x.id === sel);
  const tip = item ? loc(tipById(item.tip)) : null;
  const about = loc(place.about);
  // текст о месте стоит на месте, пока сцена едет: прошлый тает, новый вырастает вслед за пальцем
  const aboutStyle = useAnimatedStyle(() => {
    const o = offsetOf(i, pos.value);
    return { opacity: Math.max(0, 1 - Math.abs(o) * 1.7), transform: [{ translateX: -o * w }] };
  });
  const titleStyle = useAnimatedStyle(() => {
    const o = offsetOf(i, pos.value);
    return { transform: [{ translateY: o * 22 }, { scale: 1 - Math.min(1, Math.abs(o)) * 0.35 }] };
  });
  const k = width / SCENE_W;

  const close = () => {
    setSel(null);
    onFocus(false);
    home();
  };
  const pick = (it) => {
    if (sel === it.id) return close();
    setTouched(true);
    setSel(it.id);
    onFocus(true);
    stop();
    put(Q0);
    if (!reduce) spin(350);
  };
  // какой предмет под пальцем (круг нажатия r=34 вокруг каждого)
  const hit = (e) => {
    let best = null;
    let bd = HIT_R;
    for (const it of place.items) {
      const { x, y } = ITEMS[it.id];
      const d = Math.hypot(e.x / k - x, e.y / k - y);
      if (d <= bd) [best, bd] = [it, d];
    }
    return best;
  };

  // жесты собираем заново только при смене открытого предмета: пока предмет крутится, Place
  // перерисовывается каждый кадр, и новый Gesture на каждом кадре перенастраивал бы распознаватель
  const gesture = useMemo(() => {
    const tapG = Gesture.Tap()
    .runOnJS(true)
    .onBegin((e) => !sel && setPressed(hit(e)?.id ?? null))
    .onEnd((e) => {
      if (sel) return close(); // тап по столу или по предмету — назад
      const it = hit(e);
      if (it) pick(it);
    })
    .onFinalize(() => setPressed(null));
  // открытый предмет крутится пальцем во все стороны
    const turnG = Gesture.Pan()
    .runOnJS(true)
    .enabled(!!sel)
    .minDistance(6)
    .onStart(() => stop())
    .onChange((e) => put(qTurn(cur.current, e.changeX * TURN, e.changeY * TURN)))
    .onEnd((e) => {
      const vx = (e.velocityX / 1000) * 16 * TURN;
      const vy = (e.velocityY / 1000) * 16 * TURN;
      if (Math.abs(vx) + Math.abs(vy) > 0.01) coast(vx, vy);
    });
    return Gesture.Exclusive(turnG, tapG);
    // put/stop/coast/close/pick держат только рефы и сеттеры — старые копии работают так же
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, k, place]);

  const backdrop = useAnimatedStyle(() => ({ opacity: withTiming(sel ? 0 : 1, FLY) }), [sel]);

  return (
    <View>
      <GestureDetector gesture={gesture}>
        <View
          accessible
          accessibilityLabel={t(place.title)}
          accessibilityHint={sel ? undefined : t(place.hint)}
          accessibilityActions={
            sel ? [{ name: "close", label: t("common.back") }] : place.items.map((it) => ({ name: it.id, label: `${it.word} — ${loc(tipById(it.tip)).title}` }))
          }
          onAccessibilityAction={(e) => {
            const name = e.nativeEvent.actionName;
            if (name === "close") close();
            else if (place.items.find((x) => x.id === name)) pick(place.items.find((x) => x.id === name));
          }}
        >
          {/* фон — своим холстом: обрезан по краю сцены и не перерисовывается, пока предмет крутится */}
          <Animated.View style={[{ position: "absolute" }, backdrop]}>
            <Svg width={width} height={SCENE_H * k} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} style={{ overflow: "hidden" }}>
              <Backdrop id={place.id} cls={cls} />
            </Svg>
          </Animated.View>
          <View>
            <ArtClasses.Provider value={cls}>
              <Svg width={width} height={SCENE_H * k} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} style={{ overflow: "visible" }}>
                {place.items.map((it) => (
                  <Item key={it.id} it={it} c={c} on={sel === it.id} hidden={!!sel && sel !== it.id} pressed={pressed === it.id} q={sel === it.id ? q : Q0} />
                ))}
              </Svg>
            </ArtClasses.Provider>
          </View>
        </View>
      </GestureDetector>
      <View style={{ minHeight: 132, marginTop: 8, marginHorizontal: 20 }}>
        {tip ? (
          <EnterView key={tip.id} entering={tipIn} exiting={tipOut} accessibilityLiveRegion="polite">
            <Text style={{ fontFamily: "Etno", letterSpacing: 1.4, fontSize: 28, lineHeight: 34, color: c.accentDark, marginBottom: 6 }}>{item.word}</Text>
            <Text style={{ ...FONT.bold, fontSize: 15, color: c.ink, marginBottom: 4 }}>{tip.title}</Text>
            <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 20, color: c.inkSoft }}>{tip.text}</Text>
          </EnterView>
        ) : (
          <EnterView key="about" entering={touched ? hintIn : undefined} exiting={hintOut}>
            <Animated.View style={aboutStyle}>
            <Text style={{ textAlign: "center", paddingTop: 4, marginBottom: 16, ...FONT.ui, fontSize: 13, color: c.muted }}>{t(place.hint)}</Text>
            <Animated.Text accessibilityRole="header" style={[{ fontFamily: "Etno", letterSpacing: 1.4, fontSize: 28, lineHeight: 34, color: c.accentDark, marginBottom: 6, transformOrigin: "left center" }, titleStyle]}>{about.title}</Animated.Text>
            <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 20, color: c.inkSoft, marginBottom: 8 }}>{about.text}</Text>
            {about.rules.map((x) => (
              <View key={x} style={{ flexDirection: "row", gap: 8 }}>
                <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 20, color: c.accent }}>•</Text>
                <Text style={{ flex: 1, ...FONT.ui, fontSize: 13, lineHeight: 20, color: c.inkSoft }}>{x}</Text>
              </View>
            ))}
            </Animated.View>
          </EnterView>
        )}
      </View>
    </View>
  );
}

// сцена в кольце: соседи слева и справа — по кругу, pos — какая стоит в центре (дробная, пока тянут)
function Slot({ i, pos, w, children }) {
  const style = useAnimatedStyle(() => {
    return { transform: [{ translateX: offsetOf(i, pos.value) * w }] };
  });
  return <Animated.View style={[{ width: w }, style]}>{children}</Animated.View>;
}

function Dot({ on, label, onPress }) {
  const c = useColors();
  const style = useAnimatedStyle(() => ({ width: withTiming(on ? 20 : 8, CSS_EASE), backgroundColor: withTiming(on ? c.accent : c.line, CSS_EASE) }), [on, c]);
  return (
    <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }}>
      <Animated.View style={[{ height: 8, borderRadius: 999 }, style]} />
    </Pressable>
  );
}

// onLock(true) — предмет открыт: экран не прокручивается, сцены не листаются
export function TipPlaces({ onLock }) {
  const { t } = useSettings();
  const cls = useArtClasses();
  const reduce = useReducedMotion();
  const w = useWindowDimensions().width; // сцены — во всю ширину экрана (поля Screen компенсирует marginHorizontal: -16)
  const [at, setAt] = useState(0); // какая сцена стоит в центре
  const [head, setHead] = useState(0); // точки — сразу на ту, куда едем
  const [locked, setLocked] = useState(false);
  const pos = useSharedValue(0);
  const from = useSharedValue(0);

  const lock = (v) => {
    setLocked(v);
    onLock?.(v);
  };
  // доехать до сцены target (номер в кольце, может быть любым целым)
  const slide = (target) => {
    "worklet";
    runOnJS(setHead)(wrap(target));
    pos.set(withTiming(target, { duration: reduce ? 0 : 340, easing: EASE_OUT }, (done) => done && runOnJS(setAt)(wrap(target))));
  };

  const swipe = Gesture.Pan()
    .enabled(!locked)
    .activeOffsetX([-8, 8])
    .failOffsetY([-10, 10]) // вертикально — это прокрутка страницы
    .onStart(() => from.set(Math.round(pos.value)))
    .onUpdate((e) => pos.set(from.value - e.translationX / w))
    .onEnd((e) => {
      const v = e.velocityX / 1000;
      const dx = e.translationX;
      if (dx < -w * SWIPE || v < -FLICK) slide(from.value + 1);
      else if (dx > w * SWIPE || v > FLICK) slide(from.value - 1);
      else pos.set(withTiming(from.value, spring(300)));
    });

  const go = (i) => {
    if (i === head || locked) return;
    const now = Math.round(pos.get());
    slide(now + (wrap(i - wrap(now)) === 1 ? 1 : -1));
  };

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
        <View style={{ flexDirection: "row", gap: 6, marginTop: 8, marginBottom: 16 }}>
          {TIP_PLACES.map((p, i) => (
            <Dot key={p.id} on={i === head} label={t(p.title)} onPress={() => go(i)} />
          ))}
        </View>
      </View>
      <GestureDetector gesture={swipe}>
        <View style={{ marginHorizontal: -16, overflow: "hidden" }}>
          {TIP_PLACES.map((p, i) => (
              <View
                key={p.id}
                style={i === at ? null : { position: "absolute", top: 0, left: 0 }}
                pointerEvents={i === at ? "auto" : "none"}
                importantForAccessibility={i === at ? "auto" : "no-hide-descendants"}
                accessibilityElementsHidden={i !== at}
              >
                <Slot i={i} pos={pos} w={w}>
                  <Place place={p} width={w} cls={cls} onFocus={lock} i={i} pos={pos} w={w} />
                </Slot>
              </View>
            ))}
        </View>
      </GestureDetector>
    </View>
  );
}
