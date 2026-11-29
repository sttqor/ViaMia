// Слой «полёта в маршрут» — как src/FlyLayer.jsx: миниатюра тура дугой летит от кнопки к кружку
// «Маршрута» в таб-баре, на «приземлении» кружок подпрыгивает (routeBump → TabBar).
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { MapPin } from "lucide-react-native";
import { flyTarget, onFly, routeBump } from "./fly";
import { useColors } from "./theme";

const MAX_FLIGHTS = 4;
const HALF = 22; // половина миниатюры 44
const ARC_EASE = Easing.bezier(0.45, 0, 0.75, 0.4); // разгон к цели
let seq = 0;

function Flight({ id, from, to, image, delay, onDone }) {
  const c = useColors();
  const p = useSharedValue(0);
  const dist = to ? Math.hypot(to.x - from.x, to.y - from.y) : 0;
  // опорная точка — над кнопкой: сначала взлёт, потом нырок в панель
  const lift = Math.max(180, 0.6 * dist);
  const ctrl = to ? { x: from.x + (to.x - from.x) * 0.25, y: Math.min(from.y, to.y) - lift } : null;

  useEffect(() => {
    const end = () => {
      if (to) routeBump();
      onDone(id);
    };
    p.set(withDelay(delay * 1000, withTiming(1, { duration: to ? 650 : 450, easing: to ? ARC_EASE : Easing.out(Easing.ease) }, (fin) => fin && runOnJS(end)())));
  }, [p, to, delay, id, onDone]);

  const style = useAnimatedStyle(() => {
    const v = p.value;
    const bez = (a, k, b) => (1 - v) * (1 - v) * a + 2 * (1 - v) * v * k + v * v * b;
    const x = (to ? bez(from.x, ctrl.x, to.x) : from.x) - HALF;
    const y = (to ? bez(from.y, ctrl.y, to.y) : from.y - 70 * v) - HALF;
    const scale = to ? interpolate(v, [0, 0.15, 1], [0.6, 1.1, 0.4]) : interpolate(v, [0, 0.4, 1], [0.6, 1, 0.8]);
    const opacity = to ? interpolate(v, [0, 0.9, 1], [1, 1, 0]) : interpolate(v, [0, 0.5, 1], [1, 1, 0]);
    return { opacity, transform: [{ translateX: x }, { translateY: y }, { scale }, { rotate: `${to ? -18 * v : 0}deg` }] };
  });

  return (
    <Animated.View
      style={[
        { position: "absolute", left: 0, top: 0, width: 44, height: 44, borderRadius: 22, overflow: "hidden", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: c.card, backgroundColor: c.accent },
        { shadowColor: c.indigo, shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
        style,
      ]}
    >
      {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <MapPin color={c.onDark} size={20} />}
    </Animated.View>
  );
}

export function FlyLayer() {
  const [flights, setFlights] = useState([]);
  const reduce = useReducedMotion();
  useEffect(
    () =>
      onFly(({ from, image, delay }) => {
        const to = flyTarget();
        // меньше движения: без полёта, только отклик вкладки
        if (reduce) return to && routeBump();
        setFlights((list) => (list.length >= MAX_FLIGHTS ? list : [...list, { id: ++seq, from, to, image, delay }]));
      }),
    [reduce]
  );
  const done = useCallback((id) => setFlights((list) => list.filter((f) => f.id !== id)), []);
  if (!flights.length) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 1400 }]}>
      {flights.map((f) => (
        <Flight key={f.id} {...f} onDone={done} />
      ))}
    </View>
  );
}
