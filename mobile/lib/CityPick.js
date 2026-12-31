// Город: первый экран нового человека и переключатель в шапках — как src/CityPick.jsx. Открыт один город — их не видно.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { FadeInDown, SlideInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check, ChevronDown, LocateFixed, MapPin, X } from "lucide-react-native";
import { nearestCity } from "../../src/nearest-city";
import { soonCities } from "../../src/cities";
import { useContent } from "../../src/content-context";
import { useSettings } from "../../src/settings-context";
import { EnterView } from "./Enter";
import { getPosition } from "./map/position";
import { EASE_OUT, enter } from "./motion";
import { FONT, RADIUS, useColors } from "./theme";
import { IconButton } from "./ui";

export function CityScreen({ onPick }) {
  const { t } = useSettings();
  const { cities, allCities, cityName } = useContent();
  const c = useColors();
  const [near, setNear] = useState(null);
  const [state, setState] = useState(null); // null | "busy" | "failed"

  // GPS только подсказывает ближайший город, выбирает человек
  async function locate() {
    setState("busy");
    const me = await getPosition().catch(() => null);
    setNear(me ? nearestCity(cities, me).id : null);
    setState(me ? null : "failed");
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, padding: 20, justifyContent: "center", gap: 10 }}>
        <EnterView entering={FadeInDown.duration(300)} style={{ gap: 8, marginBottom: 8 }}>
          <Text style={{ ...FONT.bold, fontSize: 11, letterSpacing: 1, color: c.accent }}>{t("onb.kicker")}</Text>
          <Text style={{ ...FONT.display, fontSize: 34, lineHeight: 40, color: c.ink }}>{t("city.pick")}</Text>
        </EnterView>
        {cities.map((x, i) => (
          <EnterView key={x.id} entering={enter(140 + i * 30)}>
            <Pressable
              onPress={() => onPick(x.id)}
              accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56, paddingVertical: 8, paddingHorizontal: 14, borderRadius: RADIUS.card, borderWidth: near === x.id ? 2 : 1, borderColor: near === x.id ? c.accent : c.line, backgroundColor: c.card, transform: [{ scale: pressed ? 0.97 : 1 }] })}
            >
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: c.bg2 }}>
                <MapPin color={c.accent} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ ...FONT.heavy, fontSize: 19, color: c.ink }}>{cityName(x.id)}</Text>
                {near === x.id && <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t("city.nearest")}</Text>}
              </View>
            </Pressable>
          </EnterView>
        ))}
        {soonCities(allCities).map((x) => (
          <Pressable key={x.id} disabled accessibilityRole="button" accessibilityState={{ disabled: true }} style={{ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56, paddingVertical: 8, paddingHorizontal: 14, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: c.bg2 }}>
              <MapPin color={c.muted} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...FONT.heavy, fontSize: 19, color: c.muted }}>{cityName(x.id)}</Text>
              <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t("profile.soon")}</Text>
            </View>
          </Pressable>
        ))}
        <Pressable onPress={locate} disabled={state === "busy"} accessibilityRole="button" accessibilityState={{ busy: state === "busy" }} style={{ flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 8, minHeight: 44, opacity: state === "busy" ? 0.5 : 1 }}>
          <LocateFixed color={c.accent} size={16} />
          <Text style={{ ...FONT.bold, fontSize: 15, color: c.accent }}>{t("city.locate")}</Text>
        </Pressable>
        <Text accessibilityLiveRegion="polite" style={{ ...FONT.ui, minHeight: 19, marginTop: -6, fontSize: 13, lineHeight: 19, textAlign: "center", color: c.muted }}>{state === "failed" ? t("city.noGeo") : ""}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// название города с галочкой вниз; открывает список. Один город — ничего (или fallback)
export function CityButton({ textStyle, chevron = 16, fallback = null, style }) {
  const { t, setCity } = useSettings();
  const { city, cities, allCities, cityName } = useContent();
  const c = useColors();
  const [open, setOpen] = useState(false);
  const { height: winH } = useWindowDimensions();
  if (cities.length < 2) return fallback;
  const close = () => setOpen(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t("city.label", { city: cityName(city.id) })} style={[{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44 }, style]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[{ flexShrink: 1, ...FONT.bold, fontSize: 13, color: c.ink }, textStyle]}>{cityName(city.id)}</Text>
        <ChevronDown color={c.accent} size={chevron} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <Pressable onPress={close} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,26,40,0.5)" }}>
          <EnterView entering={SlideInDown.duration(280).easing(EASE_OUT)}>
            <Pressable onPress={() => {}} accessibilityViewIsModal style={{ maxHeight: winH * 0.85, padding: 16, paddingBottom: 32, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: c.card }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                <Text style={{ flex: 1, ...FONT.heavy, fontSize: 17, color: c.ink }}>{t("city.pick")}</Text>
                <IconButton label={t("facts.close")} onPress={close}>
                  <X color={c.ink} size={18} />
                </IconButton>
              </View>
              <ScrollView style={{ flexGrow: 0 }}>
              {cities.map((x) => (
                <Pressable
                  key={x.id}
                  onPress={() => (close(), setCity(x.id))}
                  accessibilityRole="button"
                  accessibilityState={{ selected: x.id === city.id }}
                  style={{ flexDirection: "row", alignItems: "center", minHeight: 52, borderTopWidth: 1, borderColor: c.line }}
                >
                  <Text style={{ flex: 1, ...FONT.bold, fontSize: 15, color: c.ink }}>{cityName(x.id)}</Text>
                  {x.id === city.id && <Check color={c.accent} size={18} />}
                </Pressable>
              ))}
              {soonCities(allCities).map((x) => (
                <Pressable key={x.id} disabled accessibilityRole="button" accessibilityState={{ disabled: true }} style={{ flexDirection: "row", alignItems: "center", minHeight: 52, borderTopWidth: 1, borderColor: c.line }}>
                  <Text style={{ flex: 1, ...FONT.bold, fontSize: 15, color: c.muted }}>{cityName(x.id)}</Text>
                  <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t("profile.soon")}</Text>
                </Pressable>
              ))}
              </ScrollView>
            </Pressable>
          </EnterView>
        </Pressable>
      </Modal>
    </>
  );
}
