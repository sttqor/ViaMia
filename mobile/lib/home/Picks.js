// «Куда сходить» и готовый день на главной — как Picks и ReadyDay в src/views/HomeView.jsx
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Search } from "lucide-react-native";
import { nearestTours, readyDays } from "../../../src/day-plan";
import { durationMinutes } from "../../../src/i18n";
import { useContent } from "../../../src/content-context";
import { useSettings } from "../../../src/settings-context";
import { DayCard } from "../DayCard";
import { knownPosition } from "../map/position";
import { FONT, H, RADIUS, useColors } from "../theme";
import { PressScale } from "../ui";

const PICKS = 8;

function Head({ title, children }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <Text accessibilityRole="header" style={{ flexShrink: 1, ...FONT.display, fontSize: 22, lineHeight: 27, color: c.ink }}>{title}</Text>
      {children}
    </View>
  );
}

// строка поиска: открывает карту с готовым к вводу поиском
export function HomeSearch() {
  const { t } = useSettings();
  const c = useColors();
  return (
    <PressScale onPress={() => router.navigate({ pathname: "/map", params: { search: String(Date.now()) } })} accessibilityRole="button" scale={0.98} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: H.btn, marginTop: -14, paddingHorizontal: 16, borderWidth: 1, borderColor: c.line, borderRadius: RADIUS.btn, backgroundColor: c.card }}>
      <Search color={c.accent} size={18} />
      <Text numberOfLines={1} style={{ flex: 1, ...FONT.ui, fontSize: 15, color: c.muted }}>{t("home.search")}</Text>
    </PressScale>
  );
}

// прогулки города с фото: человек здесь и разрешал геолокацию — сначала ближние
export function Picks() {
  const { t, loc, fmtDuration, fmtDistance } = useSettings();
  const { selfTours } = useContent();
  const c = useColors();
  const [me, setMe] = useState(null);
  useEffect(() => {
    let live = true;
    knownPosition().then((p) => live && setMe(p));
    return () => {
      live = false;
    };
  }, []);
  const list = useMemo(() => nearestTours(selfTours, me).slice(0, PICKS), [selfTours, me]);
  if (!list.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <Head title={t(list[0].km == null ? "home.go" : "home.near")}>
        <Pressable onPress={() => router.navigate("/tours")} accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center" }}>
          <Text style={{ ...FONT.heavy, fontSize: 13, color: c.accentDark }}>{t("home.seeAll")}</Text>
        </Pressable>
      </Head>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
        {list.map(({ tour, km }) => (
          <PressScale key={tour.id} onPress={() => router.push(`/tour/${tour.id}`)} accessibilityRole="button" style={{ width: 158, gap: 6 }}>
            <Image source={tour.image?.replace("/960px-", "/500px-")} style={{ width: 158, height: 118, borderRadius: 16, backgroundColor: c.bg2 }} contentFit="cover" />
            <Text numberOfLines={2} style={{ ...FONT.bold, fontSize: 15, lineHeight: 19, color: c.ink }}>{loc(tour).title}</Text>
            <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{`${fmtDuration(durationMinutes(tour.duration))}${km != null ? ` · ${fmtDistance(km)}` : ""}`}</Text>
          </PressScale>
        ))}
      </ScrollView>
    </View>
  );
}

export function ReadyDay() {
  const { t } = useSettings();
  const { selfTours } = useContent();
  const [day] = useMemo(() => readyDays(selfTours, 1), [selfTours]);
  if (!day) return null;
  return (
    <View style={{ gap: 10 }}>
      <Head title={t("day.title")} />
      <DayCard day={day} title={t("day.sub")} />
    </View>
  );
}
