import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSettings } from "../../../src/settings-context";
import { monthShort } from "../../../src/i18n";
import { monthsOf } from "../../../src/booking/months";
import { PressScale } from "../ui";
import { spring } from "../motion";
import { FONT, useColors } from "../theme";

const CHIP_W = 64;
const STEP = CHIP_W + 8; // ширина + отступ: место дня считаем, а не меряем — дней 365

const Day = memo(function Day({ d, label, month, on, plain, onChange, onHeight }) {
  const c = useColors();
  return (
    <PressScale
      onPress={() => onChange(d.key)}
      onLayout={onHeight}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{ width: CHIP_W, marginRight: STEP - CHIP_W, paddingVertical: 10, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: on ? (plain ? c.accent : "transparent") : c.line, backgroundColor: on ? (plain ? c.accentGlow : "transparent") : c.card }}
    >
      <Text numberOfLines={1} style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{label}</Text>
      <Text style={{ ...FONT.heavy, fontSize: 15, lineHeight: 20, color: c.ink }}>{d.date.getDate()}</Text>
      <Text numberOfLines={1} style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{month}</Text>
    </PressScale>
  );
});

// Лента дней на год вперёд: сверху месяцы, нажал — лента сразу на нём (src/booking/DateRow.jsx).
// День с ползунком: подложка переезжает к выбранной дате пружиной (layoutId="date-thumb" на сайте).
// value = null — ни один день не выбран (общая дата в брони маршрута, когда у туров разные дни)
export function DateRow({ dates, value, onChange, dayLabel }) {
  const c = useColors();
  const { t, lang } = useSettings();
  const list = useRef(null);
  const months = useMemo(() => monthsOf(dates), [dates]);
  const [height, setHeight] = useState(0);
  const x = useSharedValue(0);
  const seen = useRef(false);
  const at = dates.findIndex((d) => d.key === value);
  useEffect(() => {
    if (at < 0) return;
    x.set(seen.current ? withTiming(at * STEP, spring(320)) : at * STEP);
    seen.current = true;
  }, [at, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const onHeight = useCallback((e) => setHeight(e.nativeEvent.layout.height), []);
  // свежий обработчик без перерисовки всех дней
  const pick = useRef(onChange);
  useEffect(() => {
    pick.current = onChange;
  });
  const onPick = useCallback((key) => pick.current(key), []);
  return (
    <View style={{ gap: 8 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }} accessibilityLabel={t("booking.months")}>
        {months.map((m) => {
          const on = Boolean(value?.startsWith(m.key));
          return (
            <Pressable key={m.key} onPress={() => list.current?.scrollToOffset({ offset: m.at * STEP, animated: false })} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 999, justifyContent: "center", backgroundColor: on ? c.bg2 : "transparent" }}>
              <Text style={{ ...FONT.bold, fontSize: 13, color: on ? c.ink : c.muted }}>{`${monthShort(m.date, lang)}${m.again ? ` ${m.date.getFullYear()}` : ""}`}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <FlatList
        ref={list}
        horizontal
        showsHorizontalScrollIndicator={false}
        data={dates}
        keyExtractor={(d) => d.key}
        extraData={value}
        removeClippedSubviews={false} // иначе android спрячет подложку, когда начало списка уедет за край
        initialNumToRender={8}
        getItemLayout={(_, i) => ({ length: STEP, offset: STEP * i, index: i })}
        ListHeaderComponent={height > 0 && at >= 0 ? (
          <View style={{ width: 0, height }}>
            <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: CHIP_W, height, borderRadius: 12, borderWidth: 1, borderColor: c.accent, backgroundColor: c.accentGlow }, thumb]} />
          </View>
        ) : null}
        renderItem={({ item: d, index: i }) => (
          <Day d={d} label={dayLabel(d, i)} month={monthShort(d.date, lang)} on={d.key === value} plain={!height} onChange={onPick} onHeight={i === 0 ? onHeight : undefined} />
        )}
      />
    </View>
  );
}

// время начала тура, если в описании их несколько
export function TimeRow({ times, value, onChange }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {times.map((x) => (
        <PressScale
          key={x}
          onPress={() => onChange(x)}
          accessibilityRole="button"
          accessibilityState={{ selected: x === value }}
          style={{ minWidth: CHIP_W, minHeight: 44, paddingHorizontal: 12, justifyContent: "center", alignItems: "center", borderRadius: 12, borderWidth: 1, borderColor: x === value ? c.accent : c.line, backgroundColor: x === value ? c.accentGlow : c.card }}
        >
          <Text style={{ ...FONT.heavy, fontSize: 16, color: c.ink }}>{x}</Text>
        </PressScale>
      ))}
    </View>
  );
}
