import { Pressable, Text } from "react-native";
import { Cloud } from "lucide-react-native";
import { deg, weatherKind } from "../../../src/home-data";
import { useSettings } from "../../../src/settings-context";
import { FONT, H, RADIUS, useColors } from "../theme";
import { enter } from "../motion";
import { EnterView } from "../Enter";

// погода — маленькая горизонтальная плашка рядом с «Ош», как .wx в src/HomeBlocks.css (с 25.11):
// иконка, температура, состояние; тап обновляет (сама обновляется раз в 10 мин)
export function Weather({ weather }) {
  const { t } = useSettings();
  const c = useColors();
  const wx = weather.data;
  const kind = wx ? weatherKind(wx.code, wx.isDay) : null;
  const Icon = kind?.Icon || Cloud;
  // нет связи — цифра прошлая, и об этом сказано
  const cond = kind && !weather.failed ? t(`wx.c.${kind.key}`) : t(weather.failed ? "wx.offline" : "wx.loading");
  const temp = wx ? deg(wx.temp) : "—°";

  return (
    <EnterView entering={enter(60)}>
      <Pressable
        onPress={weather.refresh}
        disabled={weather.loading}
        accessibilityRole="button"
        accessibilityLabel={`${cond}, ${temp}. ${t("wx.refresh")}`}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          height: H.chip,
          paddingLeft: 10,
          paddingRight: 12,
          borderWidth: 1,
          borderColor: c.line,
          borderRadius: RADIUS.chip,
          backgroundColor: c.card,
          opacity: weather.loading ? 0.6 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        })}
      >
        <Icon color={c.accent} size={20} strokeWidth={1.9} />
        <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink, fontVariant: ["tabular-nums"] }}>{temp}</Text>
        <Text numberOfLines={1} style={{ maxWidth: 96, ...FONT.bold, fontSize: 13, color: c.muted }}>
          {cond}
        </Text>
      </Pressable>
    </EnterView>
  );
}
