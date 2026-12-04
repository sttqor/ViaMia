import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { Image } from "expo-image";
import { BlurView } from "expo-blur";
import { router, useLocalSearchParams } from "expo-router";
import Animated, { FadeIn, FadeInDown, SlideInDown, useAnimatedStyle, useSharedValue, withTiming, Easing } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronDown, ChevronRight, Clock, Globe, ListChecks, MapPin, MessageSquare, Navigation, Package, Sparkles, Users } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { useContent } from "../../../../src/content-context";
import { durationMinutes } from "../../../../src/i18n";
import { safeHttp } from "../../../../src/components/shared";
import { TourReviews } from "../../../lib/Reviews";
import { flyToRoute } from "../../../lib/fly";
import { FONT, RADIUS, useColors } from "../../../lib/theme";
import { useStore } from "../../../lib/store";
import { Screen } from "../../../lib/Screen";
import { BackButton, Button, ModeLabel, SaveButton, StarRow } from "../../../lib/ui";

const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
// текст появляется по очереди (STAGGER / RISE в src/components/shared.js)
const rise = (i) => FadeInDown.duration(320).delay(80 + i * 30).easing(EASE_OUT);

// раскрывающаяся строка «иконка · заголовок · стрелка» (Fold в src/views/Detail.jsx)
function Fold({ Icon, title, open, onToggle, children }) {
  const c = useColors();
  return (
    <View style={{ borderBottomWidth: 1, borderColor: c.line }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54 }}>
        <Icon color={c.accent} size={18} />
        <Text style={{ flex: 1, fontFamily: FONT.heavy, fontSize: 15, color: c.ink }}>{title}</Text>
        <ChevronDown color={c.muted2} size={18} style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }} />
      </Pressable>
      {open && <Animated.View entering={FadeIn.duration(180)} style={{ paddingLeft: 30, paddingBottom: 16 }}>{children}</Animated.View>}
    </View>
  );
}

// экран тура — как src/views/Detail.jsx: фото, описание, раскрывашки, отзывы
export default function TourScreen() {
  const { id } = useLocalSearchParams();
  const { byId } = useContent();
  const { t, loc, money, plural, fmtDuration } = useSettings();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { saved, routeIds, toggleSave, toggleRoute, account } = useStore();
  const [open, setOpen] = useState("whats");
  const fold = (key) => ({ open: open === key, onToggle: () => setOpen((o) => (o === key ? null : key)) });
  // фото обложки чуть «оседает» при открытии (HERO_IMG)
  const zoom = useSharedValue(1.08);
  useEffect(() => {
    zoom.set(withTiming(1, { duration: 1100, easing: EASE_OUT }));
  }, [zoom]);
  const heroStyle = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));

  const raw = byId(String(id));
  if (!raw) return <Screen title={t("common.nothing")} />;
  const exp = loc(raw);
  const self = !!raw.selfGuided;
  const inRoute = routeIds.includes(raw.id);
  const photos = raw.images?.length ? raw.images : [exp.image].filter(Boolean);

  const bold = { fontFamily: FONT.heavy, fontSize: 16, color: c.ink };
  const soft = { fontFamily: FONT.ui, fontSize: 15, lineHeight: 22.5, color: c.inkSoft };
  const muted = { fontFamily: FONT.ui, fontSize: 13, color: c.muted };
  const chip = (Icon, text, green) => (
    <View key={text} style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.chip, backgroundColor: green ? c.successBg : c.bg2 }}>
      {Icon && <Icon color={green ? c.success : c.inkSoft} size={13} />}
      <Text style={{ fontFamily: FONT.bold, fontSize: 13, color: green ? c.success : c.inkSoft }}>{text}</Text>
    </View>
  );
  let n = 0; // порядок появления блоков

  return (
    <View style={{ flex: 1, backgroundColor: c.card }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}>
        <View style={{ height: 240 + insets.top, overflow: "hidden", backgroundColor: c.bg2 }}>
          <Animated.View style={[{ flex: 1 }, heroStyle]}>
            <Image source={exp.image} style={{ flex: 1 }} contentFit="cover" />
          </Animated.View>
        </View>
        <View style={{ padding: 16 }}>
          <Animated.Text entering={rise(n++)} style={{ fontFamily: FONT.bold, fontSize: 11, letterSpacing: 0.22, color: c.muted, marginBottom: 4 }}>
            {`${exp.type} · ${exp.place}`}
          </Animated.Text>
          <Animated.Text entering={rise(n++)} style={{ fontFamily: FONT.display, fontSize: 22, lineHeight: 27.5, color: c.ink, marginTop: 4, marginBottom: 10 }}>
            {exp.title}
          </Animated.Text>
          <Animated.View entering={rise(n++)} style={{ flexDirection: "row", flexWrap: "wrap", gap: 14, marginBottom: 12, alignItems: "center" }}>
            <StarRow rating={exp.rating} />
            {exp.reviews > 0 && <Text style={muted}>{plural("pl.reviews", exp.reviews)}</Text>}
            <View style={{ flexDirection: "row", gap: 4, alignItems: "center" }}>
              <Clock color={c.muted} size={14} />
              <Text style={muted}>{fmtDuration(durationMinutes(exp.duration))}</Text>
            </View>
          </Animated.View>
          <Animated.View entering={rise(n++)} style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
            {exp.freeCancel && chip(null, t("detail.freeCancel"), true)}
            {exp.group && chip(Users, exp.group)}
            {exp.lang && chip(Globe, exp.lang)}
          </Animated.View>
          <Animated.Text entering={rise(n++)} style={[soft, { marginBottom: 16 }]}>{exp.description}</Animated.Text>
          {photos.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginBottom: 16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
              {photos.map((src) => <Image key={src} source={src} style={{ width: 280, height: 200, borderRadius: RADIUS.card, backgroundColor: c.bg2 }} contentFit="cover" />)}
            </ScrollView>
          )}
          <View style={{ borderTopWidth: 1, borderColor: c.line, marginBottom: 16 }}>
            {exp.highlights?.length > 0 && (
              <Fold Icon={Sparkles} title={t("detail.whatsOn")} {...fold("whats")}>
                <View style={{ gap: 8 }}>
                  {exp.highlights.map((x) => (
                    <View key={x} style={{ flexDirection: "row", gap: 8 }}>
                      <Check color={c.accent} size={15} style={{ marginTop: 3 }} />
                      <Text style={{ flex: 1, fontFamily: FONT.ui, fontSize: 15, lineHeight: 21, color: c.ink }}>{x}</Text>
                    </View>
                  ))}
                </View>
              </Fold>
            )}
            {exp.includes?.length > 0 && (
              <Fold Icon={Package} title={t("detail.includes")} {...fold("inc")}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{exp.includes.map((x) => chip(null, x))}</View>
              </Fold>
            )}
            <Fold Icon={MapPin} title={t(self ? "detail.start" : "detail.meeting")} {...fold("meet")}>
              <Text style={[muted, { marginBottom: 12 }]}>{exp.meeting}</Text>
              {exp.lat != null && exp.lng != null && (
                <Button secondary icon={<Navigation color={c.ink} size={16} />} title={t("detail.openMap")} onPress={() => router.push(`/map?to=${exp.lat},${exp.lng}&label=${encodeURIComponent(exp.title)}`)} />
              )}
            </Fold>
            {!self && (
              <Fold Icon={ListChecks} title={t("detail.howTitle")} {...fold("how")}>
              <View style={{ gap: 8 }}>
                {[t("detail.how1"), t("detail.how2"), t(exp.freeCancel ? "detail.how3cancel" : "detail.how3")].map((s, i) => (
                  <View key={i} style={{ flexDirection: "row", gap: 10 }}>
                    <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.accentGlow, alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ fontFamily: FONT.heavy, fontSize: 11, color: c.accentDark }}>{i + 1}</Text>
                    </View>
                    <Text style={{ flex: 1, fontFamily: FONT.ui, fontSize: 13, lineHeight: 18.85, color: c.inkSoft }}>{s}</Text>
                  </View>
                ))}
              </View>
              </Fold>
            )}
          </View>
          {!self && exp.agencyName ? (
            <Animated.View entering={rise(n)} style={{ marginBottom: 16 }}>
              <Pressable onPress={() => router.push(`/org?tour=${encodeURIComponent(raw.id)}`)} accessibilityRole="button" accessibilityLabel={t("org.open", { name: exp.agencyName })} style={({ pressed }) => ({ padding: 14, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, opacity: pressed ? 0.85 : 1 })}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                {raw.agencyLogo ? (
                  <Image source={raw.agencyLogo} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
                ) : (
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.solid, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontFamily: FONT.display, fontSize: 22, color: c.onSolid }}>{exp.agencyName.slice(0, 1)}</Text>
                  </View>
                )}
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={{ fontFamily: FONT.ui, fontSize: 11, color: c.muted }}>{t("detail.organizer")}</Text>
                  <Text style={{ fontFamily: FONT.heavy, fontSize: 15, color: c.ink }}>{exp.agencyName}</Text>
                </View>
                {raw.agencyVerified && <ModeLabel self verified>{t("label.verified")}</ModeLabel>}
                <ChevronRight color={c.muted} size={18} />
              </View>
              <Text style={[muted, { marginTop: 8 }]}>{t(raw.agencyVerified ? "detail.verifiedText" : "detail.fromSite")}</Text>
              <Text style={{ marginTop: 8, fontFamily: FONT.heavy, fontSize: 13, color: c.accentDark }}>{`${t("org.more")} →`}</Text>
              </Pressable>
            </Animated.View>
          ) : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <MessageSquare color={c.ink} size={16} />
            <Text style={bold}>{t("detail.reviews")}</Text>
          </View>
          <TourReviews tourId={raw.id} authorName={account?.name} />
          {!self && safeHttp(exp.url) ? (
            <Pressable onPress={() => Linking.openURL(safeHttp(exp.url))} hitSlop={8} style={{ marginTop: 12 }}>
              <Text style={{ fontFamily: FONT.heavy, fontSize: 13, color: c.accentDark }}>{`${t("detail.agencySite", { name: exp.agencyName || "" })} →`}</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      <SafeAreaView edges={["top"]} style={{ position: "absolute", left: 12, right: 12, top: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <BackButton />
        <SaveButton saved={saved.has(raw.id)} onPress={() => toggleSave(raw.id)} />
      </SafeAreaView>

      <Animated.View
        entering={SlideInDown.duration(320).easing(EASE_OUT).delay(150)}
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden", borderTopWidth: 1, borderColor: c.line }}
      >
        <BlurView intensity={40} tint={c.dark ? "dark" : "light"} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={{ backgroundColor: c.glass, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 + insets.bottom }}>
          <View>
            {self ? (
              <Text style={{ fontFamily: FONT.heavy, fontSize: 22, color: c.ink }}>{t("price.free")}</Text>
            ) : exp.price == null ? (
              <Text style={{ fontFamily: FONT.heavy, fontSize: 15, color: c.ink }}>{t("price.request")}</Text>
            ) : (
              <>
                <Text style={{ fontFamily: FONT.ui, fontSize: 11, color: c.muted }}>{t("common.from")}</Text>
                <Text style={{ fontFamily: FONT.heavy, fontSize: 22, color: c.ink }}>{money(exp.price)}</Text>
              </>
            )}
          </View>
          <View style={{ flex: 1 }}>
            {self ? (
              <Button ticker title={t(inRoute ? "card.inRoute" : "card.addRoute")} onPress={(e) => {
                  if (!inRoute) flyToRoute({ from: { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }, image: raw.image });
                  toggleRoute(raw.id);
                }} />
            ) : !raw.agencyId && safeHttp(exp.url) ? (
              // у тура с сайта нет агентства в ViaMia — заявку некому принять, бронь на их сайте (как на сайте)
              <Button title={t("detail.bookOnSite")} onPress={() => Linking.openURL(safeHttp(exp.url)).catch(() => {})} />
            ) : (
              <Button title={t("detail.pickDate")} onPress={() => router.push(`/book/${encodeURIComponent(raw.id)}`)} />
            )}
          </View>
        </View>
      </Animated.View>
    </View>
  );
}
