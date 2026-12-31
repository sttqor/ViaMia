// Маленькие карточки прогулок в ряд — как src/MiniCards.jsx. list — [{ tour, km }]
import { ScrollView, Text } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { durationMinutes } from "../../src/i18n";
import { useSettings } from "../../src/settings-context";
import { FONT, useColors } from "./theme";
import { PressScale } from "./ui";

export function MiniCards({ list, style }) {
  const { loc, fmtDuration, fmtDistance } = useSettings();
  const c = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={style} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
      {list.map(({ tour, km }) => (
        <PressScale key={tour.id} onPress={() => router.push(`/tour/${tour.id}`)} accessibilityRole="button" style={{ width: 158, gap: 6 }}>
          <Image source={tour.image?.replace("/960px-", "/500px-")} style={{ width: 158, height: 118, borderRadius: 16, backgroundColor: c.bg2 }} contentFit="cover" />
          <Text numberOfLines={2} style={{ ...FONT.bold, fontSize: 15, lineHeight: 19, color: c.ink }}>{loc(tour).title}</Text>
          <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{`${fmtDuration(durationMinutes(tour.duration))}${km != null ? ` · ${fmtDistance(km)}` : ""}`}</Text>
        </PressScale>
      ))}
    </ScrollView>
  );
}
