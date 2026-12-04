import { useEffect, useRef, useState } from "react";
import { ScrollView, Text } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { PressScale } from "../ui";
import { spring } from "../motion";
import { FONT, useColors } from "../theme";

// день с ползунком: подложка переезжает к выбранной дате пружиной (layoutId="date-thumb" на сайте).
// value = null — ни один день не выбран (общая дата в брони маршрута, когда у туров разные дни)
export function DateRow({ dates, value, onChange, dayLabel }) {
  const c = useColors();
  const [boxes, setBoxes] = useState({});
  const x = useSharedValue(0);
  const seen = useRef(false);
  const box = boxes[value];
  useEffect(() => {
    if (!box) return;
    x.set(seen.current ? withTiming(box.x, spring(320)) : box.x);
    seen.current = true;
  }, [box, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {box && <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: box.width, height: box.height, borderRadius: 12, borderWidth: 1, borderColor: c.accent, backgroundColor: c.accentGlow }, thumb]} />}
      {dates.map((d, i) => {
        const on = d.key === value;
        return (
          <PressScale
            key={d.key}
            onPress={() => onChange(d.key)}
            onLayout={(e) => {
              const { x: bx, width, height } = e.nativeEvent.layout;
              setBoxes((b) => (b[d.key]?.x === bx && b[d.key]?.width === width ? b : { ...b, [d.key]: { x: bx, width, height } }));
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={{ width: 64, paddingVertical: 10, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: on && box ? "transparent" : on ? c.accent : c.line, backgroundColor: on ? (box ? "transparent" : c.accentGlow) : c.card }}
          >
            <Text style={{ fontFamily: FONT.bold, fontSize: 12, color: c.muted }}>{dayLabel(d, i)}</Text>
            <Text style={{ fontFamily: FONT.heavy, fontSize: 20, color: c.ink }}>{d.date.getDate()}</Text>
          </PressScale>
        );
      })}
    </ScrollView>
  );
}
