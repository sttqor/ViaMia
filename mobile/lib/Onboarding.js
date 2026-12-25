import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FadeInDown, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { Briefcase, Compass } from "lucide-react-native";
import { useSettings } from "../../src/settings-context";
import { FONT, RADIUS, useColors } from "./theme";
import { EASE_OUT, enter } from "./motion";
import { EnterView } from "./Enter";


function Card({ o, i, picked, onPress }) {
  const c = useColors();
  const isPicked = picked === o.id;
  const anim = useAnimatedStyle(() => ({
    opacity: withTiming(!picked || isPicked ? 1 : 0.35, { duration: 220, easing: EASE_OUT }),
    transform: [{ scale: withTiming(isPicked ? 1.02 : 1, { duration: 220, easing: EASE_OUT }) }],
  }));
  return (
    <EnterView entering={enter(140 + i * 60)} style={anim}>
      <Pressable
        onPress={onPress}
        accessibilityRole="radio"
        accessibilityState={{ checked: isPicked }}
        style={{ padding: 20, gap: 8, borderRadius: RADIUS.card, borderWidth: isPicked ? 2 : 1, borderColor: isPicked ? c.accent : c.line, backgroundColor: c.card }}
      >
        <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: c.bg2 }}>
          <o.Icon color={c.accent} size={24} />
        </View>
        <Text style={{ ...FONT.heavy, fontSize: 19, color: c.ink }}>{o.title}</Text>
        <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 19, color: c.muted }}>{o.text}</Text>
        {o.tag ? <Text style={{ alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, overflow: "hidden", backgroundColor: c.gold, ...FONT.bold, fontSize: 11, color: c.indigo }}>{o.tag}</Text> : null}
      </Pressable>
    </EnterView>
  );
}

// первый экран: «вы турист?» → приложение без входа, «вы турагентство?» → вход в кабинет
export function Onboarding({ onPick }) {
  const { t } = useSettings();
  const c = useColors();
  const [picked, setPicked] = useState(null);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  const options = [
    { id: "tourist", Icon: Compass, title: t("onb.touristTitle"), text: t("onb.touristText") },
    { id: "agency", Icon: Briefcase, title: t("onb.agencyTitle"), text: t("onb.agencyText") },
  ];
  const pick = (id) => {
    if (picked) return;
    setPicked(id);
    timer.current = setTimeout(() => onPick(id), 280);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, padding: 20, justifyContent: "center", gap: 16 }} accessibilityRole="radiogroup" accessibilityLabel={t("mode.label")}>
        <EnterView entering={FadeInDown.duration(300)} style={{ gap: 8, marginBottom: 8 }}>
          <Text style={{ ...FONT.bold, fontSize: 11, letterSpacing: 1, color: c.accent }}>{t("onb.kicker")}</Text>
          <Text style={{ ...FONT.display, fontSize: 34, lineHeight: 40, color: c.ink }}>{t("onb.roleTitle")}</Text>
        </EnterView>
        {options.map((o, i) => (
          <Card key={o.id} o={o} i={i} picked={picked} onPress={() => pick(o.id)} />
        ))}
        {/* переустановили приложение: вход вернёт избранное, маршрут и брони */}
        <Pressable onPress={() => pick("login")} accessibilityRole="button" style={{ minHeight: 44, alignSelf: "center", justifyContent: "center" }}>
          <Text style={{ ...FONT.bold, fontSize: 15, color: c.accent }}>{t("onb.haveAccount")}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
