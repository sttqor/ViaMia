import { Pressable, Text, View } from "react-native";
import { Check, CloudDownload } from "lucide-react-native";
import { useContent } from "../../../src/content-context";
import { useSettings } from "../../../src/settings-context";
import { useTakeDay } from "../../../src/useTakeDay";
import { downloadOshMap, offlineMapSaved } from "../map/offline";
import { FONT, cardBox, useColors } from "../theme";

const MAP = { download: downloadOshMap, saved: offlineMapSaved };

// «Взять день с собой» — как src/TakeDay.jsx на сайте
export function TakeDay({ items }) {
  const c = useColors();
  const { t } = useSettings();
  const { city } = useContent();
  const { pct, error, ready, take, can, mb } = useTakeDay(items, city, MAP);
  if (!can) return null;
  const busy = pct != null;
  const sub = busy ? t("offline.progress", { pct }) : error ? t("offline.error") : ready ? t("day.keptSub") : t(mb ? "day.keepSub" : "day.keepSub0", { mb });
  const Icon = ready ? Check : CloudDownload;
  return (
    <Pressable onPress={take} disabled={busy || ready} accessibilityRole="button" accessibilityState={{ busy, disabled: busy || ready }} style={({ pressed }) => ({ marginTop: 12, padding: 14, flexDirection: "row", alignItems: "center", gap: 12, ...cardBox(c), opacity: pressed ? 0.7 : 1 })}>
      <Icon color={ready ? c.success : c.accent} size={18} />
      <View style={{ flex: 1 }}>
        <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{t(ready ? "day.kept" : "day.keep")}</Text>
        <Text accessibilityLiveRegion="polite" style={{ ...FONT.ui, fontSize: 13, lineHeight: 18, marginTop: 2, color: error ? c.danger : c.muted }}>{sub}</Text>
        {busy && (
          <View style={{ height: 4, marginTop: 6, borderRadius: 2, overflow: "hidden", backgroundColor: c.bg2 }}>
            <View style={{ height: 4, width: `${pct}%`, backgroundColor: c.accent }} />
          </View>
        )}
      </View>
    </Pressable>
  );
}
