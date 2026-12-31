// Город: первый экран нового человека и переключатель в шапках — как src/CityPick.jsx. Открыт один город — их не видно.
import { useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { FadeInDown, SlideInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check, ChevronDown, Globe, LocateFixed, X } from "lucide-react-native";
import { nearestCity } from "../../src/nearest-city";
import { cityAbout, soonCities } from "../../src/cities";
import { CITY_PHOTOS, CITY_PHOTO_CREDIT } from "../../src/city-photos.js";
import { LANGUAGES } from "../../src/i18n";
import { useContent } from "../../src/content-context";
import { useSettings } from "../../src/settings-context";
import { EnterView } from "./Enter";
import { getPosition } from "./map/position";
import { EASE_OUT, enter } from "./motion";
import { FONT, RADIUS, useColors } from "./theme";
import { IconButton } from "./ui";

// первый экран нового человека: город, язык; агентству и тому, у кого есть аккаунт, — ссылки снизу
export function CityScreen({ onPick, onAgency, onLogin }) {
  const { t, lang } = useSettings();
  const { cities, allCities, cityName } = useContent();
  const c = useColors();
  const { width } = useWindowDimensions();
  const cardW = (Math.min(width, 520) - 40 - 10) / 2;
  const [near, setNear] = useState(null);
  const [state, setState] = useState(null); // null | "busy" | "failed"
  const [langs, setLangs] = useState(false);

  // GPS только подсказывает ближайший город, выбирает человек
  async function locate() {
    setState("busy");
    const me = await getPosition().catch(() => null);
    setNear(me ? nearestCity(cities, me).id : null);
    setState(me ? null : "failed");
  }

  const link = { ...FONT.bold, fontSize: 15, color: c.accent };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, width: "100%", maxWidth: 520, alignSelf: "center", padding: 20, justifyContent: "center", gap: 14 }}>
        <EnterView entering={FadeInDown.duration(300)} style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Text style={{ flex: 1, ...FONT.bold, fontSize: 11, letterSpacing: 1, color: c.accent }}>{t("onb.kicker")}</Text>
            <Pressable onPress={() => setLangs(true)} accessibilityRole="button" accessibilityLabel={t("profile.language")} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
              <Globe color={c.accent} size={16} />
              <Text style={{ ...FONT.bold, fontSize: 13, color: c.ink }}>{LANGUAGES.find((l) => l.code === lang)?.native}</Text>
              <ChevronDown color={c.muted} size={16} />
            </Pressable>
          </View>
          <Text style={{ ...FONT.display, fontSize: 30, lineHeight: 36, color: c.ink }}>{t("city.pick")}</Text>
          <Text style={{ ...FONT.ui, fontSize: 15, lineHeight: 21, color: c.muted }}>{t("city.hint")}</Text>
        </EnterView>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {cities.map((x, i) => (
            <EnterView key={x.id} entering={enter(140 + i * 30)}>
              <Pressable
                onPress={() => onPick(x.id)}
                accessibilityRole="button"
                accessibilityLabel={cityName(x.id)}
                accessibilityHint={cityAbout(t, x.id)}
                style={({ pressed }) => ({ width: cardW, height: cardW / 1.5, justifyContent: "flex-end", overflow: "hidden", borderRadius: RADIUS.card, borderWidth: near === x.id ? 3 : 0, borderColor: c.accent, backgroundColor: c.indigo, transform: [{ scale: pressed ? 0.97 : 1 }] })}
              >
                {CITY_PHOTOS[x.id] && <Image source={CITY_PHOTOS[x.id]} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />}
                <LinearGradient colors={["rgba(20,26,40,0)", "rgba(20,26,40,0.86)"]} locations={[0, 0.62]} style={{ paddingTop: 30, paddingHorizontal: 12, paddingBottom: 10 }}>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={{ ...FONT.heavy, fontSize: 17, lineHeight: 21, color: "#fff" }}>{cityName(x.id)}</Text>
                  <Text numberOfLines={2} style={{ ...FONT.ui, fontSize: 11, lineHeight: 14, color: "#fff" }}>{near === x.id ? t("city.nearest") : cityAbout(t, x.id)}</Text>
                </LinearGradient>
              </Pressable>
            </EnterView>
          ))}
          {soonCities(allCities).map((x) => (
            <View key={x.id} style={{ width: cardW, height: cardW / 1.5, justifyContent: "flex-end", padding: 12, borderRadius: RADIUS.card, backgroundColor: c.indigo, opacity: 0.6 }}>
              <Text style={{ ...FONT.heavy, fontSize: 17, color: "#fff" }}>{cityName(x.id)}</Text>
              <Text style={{ ...FONT.ui, fontSize: 11, color: "#fff" }}>{t("profile.soon")}</Text>
            </View>
          ))}
        </View>
        <Pressable onPress={locate} disabled={state === "busy"} accessibilityRole="button" accessibilityState={{ busy: state === "busy" }} style={{ flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 8, minHeight: 44, opacity: state === "busy" ? 0.5 : 1 }}>
          <LocateFixed color={c.accent} size={16} />
          <Text style={link}>{t("city.locate")}</Text>
        </Pressable>
        {state === "failed" && <Text accessibilityLiveRegion="polite" style={{ ...FONT.ui, marginTop: -10, fontSize: 13, lineHeight: 19, textAlign: "center", color: c.muted }}>{t("city.noGeo")}</Text>}
        <View style={{ alignItems: "center" }}>
          {/* переустановили приложение: вход вернёт избранное, маршрут и брони */}
          <Pressable onPress={onLogin} accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={link}>{t("onb.haveAccount")}</Text>
          </Pressable>
          <Pressable onPress={onAgency} accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={link}>{t("onb.agencyTitle")}</Text>
          </Pressable>
          <Text style={{ ...FONT.ui, marginTop: 8, fontSize: 10, lineHeight: 14, textAlign: "center", color: c.muted }}>{CITY_PHOTO_CREDIT}</Text>
        </View>
      </ScrollView>
      <LangSheet open={langs} onClose={() => setLangs(false)} />
    </SafeAreaView>
  );
}

// лист снизу: заголовок, крестик и строки
function Sheet({ open, title, onClose, children }) {
  const { t } = useSettings();
  const c = useColors();
  const { height: winH } = useWindowDimensions();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,26,40,0.5)" }}>
        <EnterView entering={SlideInDown.duration(280).easing(EASE_OUT)}>
          <Pressable onPress={() => {}} accessibilityViewIsModal style={{ maxHeight: winH * 0.85, padding: 16, paddingBottom: 32, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: c.card }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
              <Text style={{ flex: 1, ...FONT.heavy, fontSize: 17, color: c.ink }}>{title}</Text>
              <IconButton label={t("facts.close")} onPress={onClose}>
                <X color={c.ink} size={18} />
              </IconButton>
            </View>
            <ScrollView style={{ flexGrow: 0 }}>{children}</ScrollView>
          </Pressable>
        </EnterView>
      </Pressable>
    </Modal>
  );
}

function LangSheet({ open, onClose }) {
  const { t, lang, setLang } = useSettings();
  const c = useColors();
  return (
    <Sheet open={open} title={t("profile.language")} onClose={onClose}>
      {LANGUAGES.map((l) => (
        <Pressable key={l.code} onPress={() => (onClose(), setLang(l.code))} accessibilityRole="button" accessibilityState={{ selected: l.code === lang }} style={{ flexDirection: "row", alignItems: "center", minHeight: 52, borderTopWidth: 1, borderColor: c.line }}>
          <Text style={{ flex: 1, ...FONT.bold, fontSize: 15, color: c.ink }}>{l.native}</Text>
          {l.code === lang && <Check color={c.accent} size={18} />}
        </Pressable>
      ))}
    </Sheet>
  );
}

// название города с галочкой вниз; открывает список. Один город — ничего (или fallback)
export function CityButton({ textStyle, chevron = 16, fallback = null, style }) {
  const { t, setCity } = useSettings();
  const { city, cities, allCities, cityName } = useContent();
  const c = useColors();
  const [open, setOpen] = useState(false);
  if (cities.length < 2) return fallback;
  const close = () => setOpen(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t("city.label", { city: cityName(city.id) })} style={[{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44 }, style]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[{ flexShrink: 1, ...FONT.bold, fontSize: 13, color: c.ink }, textStyle]}>{cityName(city.id)}</Text>
        <ChevronDown color={c.accent} size={chevron} />
      </Pressable>
      <Sheet open={open} title={t("city.pick")} onClose={close}>
        {cities.map((x) => (
          <Pressable
            key={x.id}
            onPress={() => (close(), setCity(x.id))}
            accessibilityRole="button"
            accessibilityState={{ selected: x.id === city.id }}
            style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58, borderTopWidth: 1, borderColor: c.line }}
          >
            {CITY_PHOTOS[x.id] && <Image source={CITY_PHOTOS[x.id]} resizeMode="cover" style={{ width: 56, height: 42, borderRadius: 10 }} />}
            <View style={{ flex: 1 }}>
              <Text style={{ ...FONT.bold, fontSize: 15, color: c.ink }}>{cityName(x.id)}</Text>
              <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{cityAbout(t, x.id)}</Text>
            </View>
            {x.id === city.id && <Check color={c.accent} size={18} />}
          </Pressable>
        ))}
        {soonCities(allCities).map((x) => (
          <Pressable key={x.id} disabled accessibilityRole="button" accessibilityState={{ disabled: true }} style={{ flexDirection: "row", alignItems: "center", minHeight: 58, borderTopWidth: 1, borderColor: c.line }}>
            <Text style={{ flex: 1, ...FONT.bold, fontSize: 15, color: c.muted }}>{cityName(x.id)}</Text>
            <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t("profile.soon")}</Text>
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}
