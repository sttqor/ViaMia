import { Text, useWindowDimensions, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { withTiming } from "react-native-reanimated";
import { useSettings } from "../../../src/settings-context";
import { TIP_PLACES } from "../../../src/tips-data";
import { PressScale } from "../ui";
import { EASE_OUT } from "../motion";
import { FONT, RADIUS, useColors } from "../theme";
import { SceneArt } from "./TipPlaces";
import { EnterView } from "../Enter";

const CARD_IN = { duration: 300, easing: EASE_OUT };
const cardIn = () => {
  "worklet";
  return { initialValues: { opacity: 0, transform: [{ translateY: 12 }] }, animations: { opacity: withTiming(1, CARD_IN), transform: [{ translateY: withTiming(0, CARD_IN) }] } };
};

// карточка на главной — как TipsCard в src/TipsParts.jsx: стол с предметами, тап — экран «Советы»
export function TipsCard({ onOpen }) {
  const { t } = useSettings();
  const c = useColors();
  const place = TIP_PLACES[0];
  const art = useWindowDimensions().width - 32 - 32; // экран − поля главной − поля карточки
  return (
    <EnterView entering={cardIn}>
      <PressScale
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${t("tips.title")}. ${t(place.hint)}`}
        scale={0.98}
        style={{ gap: 10, paddingTop: 16, paddingHorizontal: 16, paddingBottom: 14, borderWidth: 1, borderColor: c.line, borderRadius: RADIUS.card, backgroundColor: c.card }}
      >
        <View style={{ gap: 2 }}>
          <Text style={{ ...FONT.display, fontSize: 17, color: c.ink }}>{t("tips.title")}</Text>
          <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t("tips.subtitle")}</Text>
        </View>
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <SceneArt place={place} width={art} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Text style={{ ...FONT.bold, fontSize: 13, color: c.accentDark }}>{t(place.hint)}</Text>
          <ChevronRight color={c.accentDark} size={16} />
        </View>
      </PressScale>
    </EnterView>
  );
}
