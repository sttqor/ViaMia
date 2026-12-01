import { useEffect, useRef, useState } from "react";
import { AppState, Linking, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { router, useScrollToTop } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Speech from "expo-speech";
import Animated, { FadeInDown, SlideInDown } from "react-native-reanimated";
import { ChevronRight, Phone, X } from "lucide-react-native";
import { OSH, SOS, toRussianSounds, useOshWeather } from "../../../../src/home-data";
import { useSettings } from "../../../../src/settings-context";
import { BellButton, IconButton } from "../../../lib/ui";
import { PhraseStack } from "../../../lib/PhraseStack";
import { TABBAR_SPACE } from "../../../lib/TabBar";
import { Weather } from "../../../lib/home/Weather";
import { TipsCard } from "../../../lib/tips/TipsCard";
import { tabScroll } from "../../../lib/fly";
import { FONT, RADIUS, useColors } from "../../../lib/theme";
import { EASE_OUT, enter } from "../../../lib/motion";
import { TundukBg } from "../../../lib/Status";

// голос для кыргызской фразы: ky → kk → ru (как useSpeak в src/HomeBlocks.jsx)
let voicePick = null;
async function speakKy(text, onDone) {
  voicePick ??= Speech.getAvailableVoicesAsync()
    .then((vs) => {
      const by = (re) => vs.find((v) => re.test(v.language));
      const native = by(/^ky/i) || by(/^kk/i);
      return native ? { voice: native, native: true } : { voice: by(/^ru/i), native: false };
    })
    .catch(() => ({ native: false }));
  const { voice, native } = await voicePick;
  Speech.stop();
  Speech.speak(native ? text : toRussianSounds(text), {
    voice: voice?.identifier,
    language: voice?.language || "ru-RU",
    rate: 0.82,
    onDone,
    onStopped: onDone,
    onError: onDone,
  });
}

// главная — как src/views/HomeView.jsx: «Ош» и погода, сторис фактов, быстрые кнопки, фразы, SOS
export default function HomeScreen() {
  const { t, locale } = useSettings();
  const c = useColors();
  const scroll = useRef(null);
  useScrollToTop(scroll);
  const weather = useOshWeather();
  const [now, setNow] = useState(() => new Date());
  const [speaking, setSpeaking] = useState(null);
  const [sosOpen, setSosOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30 * 1000);
    return () => clearInterval(id);
  }, []);
  // вернулись в приложение — свежие время и погода (на сайте это visibilitychange)
  const refreshWx = useRef(weather.refresh);
  useEffect(() => {
    refreshWx.current = weather.refresh;
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st !== "active") return;
      setNow(new Date());
      refreshWx.current();
    });
    return () => sub.remove();
  }, []);
  const dateText = new Intl.DateTimeFormat(locale, { timeZone: OSH.tz, weekday: "long", day: "numeric", month: "long" }).format(now);
  const timeText = new Intl.DateTimeFormat(locale, { timeZone: OSH.tz, hour: "2-digit", minute: "2-digit" }).format(now);

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <TundukBg />
      <ScrollView ref={scroll} onScroll={tabScroll} scrollEventThrottle={16} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: TABBAR_SPACE + 16 }}>
        <Animated.View entering={FadeInDown.duration(350)} style={{ flexDirection: "row", alignItems: "flex-end", gap: 12 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontFamily: FONT.display, fontSize: 40, lineHeight: 46, color: c.ink }}>{t("home.city")}</Text>
            <Text style={{ fontFamily: FONT.bold, fontSize: 13, color: c.muted }}>{`${dateText.charAt(0).toUpperCase()}${dateText.slice(1)} · ${timeText}`}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Weather weather={weather} />
            <BellButton />
          </View>
        </Animated.View>

        {/* советы: стол с предметами — как TipsCard на сайте (факты и кружки убраны 29.11) */}
        <TipsCard onOpen={() => router.push("/tips")} />

        {/* фразы на кыргызском — стопка со свайпом */}
        <Animated.View entering={enter(240)}>
          <PhraseStack
            speaking={speaking}
            speak={(i, text) => {
              setSpeaking(i);
              speakKy(text, () => setSpeaking((s) => (s === i ? null : s)));
            }}
          />
        </Animated.View>

        {/* SOS */}
        <Pressable
          onPress={() => setSosOpen(true)}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 76, paddingVertical: 14, paddingHorizontal: 16, borderRadius: RADIUS.card, backgroundColor: c.danger, shadowColor: c.danger, shadowOpacity: 0.28, shadowRadius: 13, shadowOffset: { width: 0, height: 10 }, elevation: 6, transform: [{ scale: pressed ? 0.98 : 1 }] })}
        >
          <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.22)" }}>
            <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: c.onDark }}>
              <Text style={{ fontFamily: FONT.heavy, fontSize: 15, letterSpacing: 0.6, color: c.danger }}>SOS</Text>
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONT.heavy, fontSize: 16, color: c.onDark }}>{t("sos.cardTitle")}</Text>
            <Text style={{ fontFamily: FONT.ui, fontSize: 13, color: "rgba(255,255,255,0.88)" }}>{t("sos.cardText")}</Text>
          </View>
          <ChevronRight color={c.onDark} size={20} />
        </Pressable>
      </ScrollView>

      {/* лист SOS */}
      <Modal visible={sosOpen} transparent animationType="fade" onRequestClose={() => setSosOpen(false)}>
        <Pressable onPress={() => setSosOpen(false)} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,26,40,0.5)" }}>
          <Animated.View entering={SlideInDown.duration(280).easing(EASE_OUT)}>
            <Pressable onPress={() => {}} accessibilityViewIsModal style={{ padding: 16, paddingBottom: 32, gap: 10, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: c.card }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Text style={{ flex: 1, fontFamily: FONT.heavy, fontSize: 18, color: c.ink }}>{t("sos.title")}</Text>
                <IconButton label={t("facts.close")} onPress={() => setSosOpen(false)}>
                  <X color={c.ink} size={18} />
                </IconButton>
              </View>
              <Pressable onPress={() => Linking.openURL("tel:112")} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: RADIUS.card, backgroundColor: c.danger }}>
                <Phone color={c.onDark} size={22} />
                <View>
                  <Text style={{ fontFamily: FONT.heavy, fontSize: 22, color: c.onDark }}>112</Text>
                  <Text style={{ fontFamily: FONT.ui, color: "rgba(255,255,255,0.88)" }}>{t("sos.112")}</Text>
                </View>
              </Pressable>
              {SOS.slice(1).map((s) => (
                <Pressable key={s.num} onPress={() => Linking.openURL(`tel:${s.num}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line }}>
                  <Text style={{ width: 44, fontFamily: FONT.heavy, fontSize: 18, color: c.danger }}>{s.num}</Text>
                  <Text style={{ flex: 1, fontFamily: FONT.ui, color: c.ink }}>{t(s.key)}</Text>
                  <Phone color={c.ink} size={16} />
                </Pressable>
              ))}
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
