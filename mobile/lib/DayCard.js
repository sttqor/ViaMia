// Готовый день — как src/DayCard.jsx: фото точек, итог и «Взять этот день». На главной и в «Маршруте».
import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { planRoute } from "../../src/route-plan";
import { takeDay } from "../../src/day-plan";
import { editRoute } from "../../src/cities";
import { trackUse } from "../../src/track";
import { useContent } from "../../src/content-context";
import { useSettings } from "../../src/settings-context";
import { DEFAULT_ROUTE, useStore } from "./store";
import { FONT, cardBox, useColors } from "./theme";
import { Button } from "./ui";

// onTaken — день взяли (карточка по ссылке уходит)
export function DayCard({ day, title, onTaken }) {
  const { t, loc, plural, fmtDuration, setTravelMode } = useSettings();
  const { city } = useContent();
  const { cityRoute, setRouteIds } = useStore();
  const c = useColors();
  const { totalMin } = planRoute(day);
  const take = () => {
    const ids = (list) => list.map((x) => x.id);
    setRouteIds((prev) => editRoute(prev, ids(cityRoute), ids(takeDay(cityRoute, day, DEFAULT_ROUTE))));
    day.forEach((x) => trackUse("route_add", city.id, x.id));
    setTravelMode("self");
    onTaken?.();
    router.navigate("/route");
  };
  return (
    <View style={{ padding: 16, gap: 12, ...cardBox(c) }}>
      <View style={{ gap: 2 }}>
        <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{title}</Text>
        <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{`${plural("pl.stops", day.length)} · ${fmtDuration(Math.round(totalMin / 30) * 30)}`}</Text>
      </View>
      <View>
        {day.map((x, i) => (
          <Pressable key={x.id} onPress={() => router.push(`/tour/${x.id}`)} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52 }}>
            {i > 0 && <View style={{ position: "absolute", top: -5, left: 21, width: 2, height: 10, backgroundColor: c.accent }} />}
            <Image source={x.image?.replace("/960px-", "/250px-")} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
            <Text style={{ flex: 1, ...FONT.bold, fontSize: 15, color: c.ink }}>{loc(x).title}</Text>
          </Pressable>
        ))}
      </View>
      <Button title={t("day.take")} onPress={take} />
    </View>
  );
}
