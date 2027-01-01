import { useEffect, useState } from "react";
import { Pressable, Share, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { BlurView } from "expo-blur";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import Animated, { Easing, SlideInDown, useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { BadgeCheck, ChevronRight, Share2 } from "lucide-react-native";
import { isEatery, priceText } from "../../../../src/components/shared";
import { factRows, isGuideRequest, walkFacts } from "../../../../src/tour-filter";
import { hoursRow } from "../../../../src/walk-hours";
import { MiniMap } from "../../../lib/map/MiniMap";
import { pathMatters, pathText, regionsOf } from "../../../../src/cities";
import { splitCredit, tourUrl } from "../../../../src/place-card";
import { useShowOnMap } from "../../../lib/shownCity";
import { useSettings } from "../../../../src/settings-context";
import { useContent } from "../../../../src/content-context";
import { planDays, tourLength } from "../../../../src/tour-plan";
import { useAuth } from "../../../../src/auth-context";
import { track, trackUse } from "../../../../src/track";
import { TourReviews } from "../../../lib/Reviews";
import { ReportSheet } from "../../../lib/ReportSheet";
import { TourHero } from "../../../lib/tour/TourHero";
import { flyToRoute } from "../../../lib/fly";
import { FONT, H, RADIUS, useColors } from "../../../lib/theme";
import { useStore } from "../../../lib/store";
import { Screen } from "../../../lib/Screen";
import { Loader } from "../../../lib/Status";
import { BackButton, Button, IconButton, SaveButton } from "../../../lib/ui";
import { EnterView } from "../../../lib/Enter";

const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
// строки без галочек и чипов (.detail-list)
function Lines({ items }) {
  const c = useColors();
  return (
    <View style={{ gap: 10 }}>
      {items.map((x) => <Text key={x} style={{ ...FONT.ui, fontSize: 15, lineHeight: 22.5, color: c.inkSoft }}>{x}</Text>)}
    </View>
  );
}

// программа по дням (Schedule в src/views/Detail.jsx)
function Schedule({ days }) {
  const c = useColors();
  return days.map((d, i) => (
    <View key={i} style={{ paddingLeft: d.label ? 24 : 0, paddingBottom: i < days.length - 1 ? 26 : 0 }}>
      {d.label ? <View style={{ position: "absolute", left: 0, top: 6, width: 9, height: 9, borderRadius: 5, backgroundColor: c.accent }} /> : null}
      {d.label && i < days.length - 1 ? <View style={{ position: "absolute", left: 4, top: 22, bottom: 2, width: 1, backgroundColor: c.line }} /> : null}
      {d.label ? <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 20, color: c.muted }}>{d.label}</Text> : null}
      {d.title ? <Text style={{ ...FONT.heavy, fontSize: 16, lineHeight: 22, color: c.ink, marginBottom: 4 }}>{d.title}</Text> : null}
      {d.items.map((p, k) => (
        <View key={k} style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
          {p.time ? <Text style={{ width: 46, ...FONT.ui, fontSize: 15, lineHeight: 22, color: c.muted }}>{p.time}</Text> : null}
          <Text style={{ flex: 1, ...FONT.ui, fontSize: 15, lineHeight: 22, color: c.inkSoft }}>{p.title}</Text>
        </View>
      ))}
    </View>
  ));
}

// экран тура — как src/views/Detail.jsx: фото сжимается в шапку, что включено, расписание, описание, отзывы
export default function TourScreen() {
  const { id } = useLocalSearchParams();
  const { byId, city, cityName, toursStatus } = useContent();
  const showOnMap = useShowOnMap();
  const { t, loc, lang, locale, money, moneyParts, fmtDuration } = useSettings();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { saved, routeIds, toggleSave, toggleRoute } = useStore();
  const { user } = useAuth();
  const [reporting, setReporting] = useState(null); // жалоба: { kind, id }
  // размер самого экрана: useWindowDimensions на android бывает без системных полос, поэтому уточняем по onLayout
  const win = useWindowDimensions();
  const [box, setBox] = useState(null);
  const { width, height } = box || win;
  const min = insets.top + 190; // высота сжатой шапки
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });

  const focused = useIsFocused(); // часы и батарея светлые: вверху тёмное фото

  const raw = byId(String(id));
  // воронка — только туры из базы, прогулки «сам» не бронируют и считаются по городу
  const home = regionsOf(raw)[0];
  const walk = raw?.selfGuided;
  useEffect(() => {
    if (walk) trackUse("walk_open", home, raw?.id);
    else track("tour_view", raw?.id);
  }, [walk, home, raw?.id]);
  // по ссылке приложение открылось раньше, чем пришли туры агентств
  if (!raw && toursStatus === "loading") return <Loader full />;
  if (!raw) return <Screen title={t("common.nothing")} />;
  const exp = loc(raw);
  const self = !!raw.selfGuided;
  const inRoute = routeIds.includes(raw.id);
  const photos = raw.images?.length ? raw.images : [exp.image].filter(Boolean);

  const days = planDays(exp.itinerary);
  const { points: highlights, credit } = splitCredit(raw, exp.highlights);
  const included = [...(exp.includes || []), exp.freeCancel && t("detail.freeCancel").replace(/^✓\s*/, "")].filter(Boolean);
  const length = fmtDuration(tourLength(exp));
  // одна тихая строка под названием
  const facts = [exp.rating != null && `★ ${exp.rating.toFixed(1)}`, length, exp.lang, exp.group].filter(Boolean);
  const heading = { ...FONT.heavy, fontSize: 20, lineHeight: 25, color: c.ink, marginBottom: 14 };
  const divided = { marginTop: 28, paddingTop: 28, borderTopWidth: 1, borderColor: c.line };
  const muted = { ...FONT.ui, fontSize: 13, color: c.muted };

  return (
    <View
      style={{ flex: 1, backgroundColor: c.bg }}
      onLayout={(e) => {
        const l = e.nativeEvent.layout;
        if (l.height !== height || l.width !== width) setBox({ width: l.width, height: l.height });
      }}
    >
      {focused && <StatusBar style="light" />}
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" contentContainerStyle={{ paddingBottom: 110 + insets.bottom, minHeight: height * 2 - min }}>
        <TourHero y={y} width={width} height={height} min={min} photos={photos} title={exp.title} facts={facts.join(" · ")} />
        <View style={{ paddingHorizontal: 24, paddingTop: 28, paddingBottom: 32 }}>
          {self && !isEatery(raw) && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 16, marginBottom: 28, paddingBottom: 28, borderBottomWidth: 1, borderColor: c.line }}>
              {[...factRows(raw, t, length), ...hoursRow(raw, t, lang)].map(([k, v]) => (
                <View key={k} style={{ width: "50%", paddingRight: 12 }}>
                  <Text style={muted}>{k}</Text>
                  <Text style={{ ...FONT.bold, fontSize: 16, lineHeight: 21, marginTop: 2, color: c.ink }}>{v[0].toLocaleUpperCase(locale) + v.slice(1)}</Text>
                </View>
              ))}
            </View>
          )}
          {pathMatters(raw, city.id) && <Text style={[muted, { marginBottom: 20 }]}>{pathText(raw, cityName, t)}</Text>}
          {included.length > 0 && (
            <View>
              <Text style={heading}>{t("detail.includes")}</Text>
              <Lines items={included} />
            </View>
          )}
          {(days.length > 0 || highlights.length > 0) && (
            <View style={included.length > 0 && divided}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                <Text style={[heading, { flexShrink: 1 }]}>{t(days.length ? "detail.schedule" : "detail.whatsOn")}</Text>
                <Text style={[heading, { color: c.accentDark }]}>{length}</Text>
              </View>
              {days.length > 0 ? <Schedule days={days} /> : <Lines items={highlights} />}
            </View>
          )}
          {exp.description ? (
            <View style={(included.length > 0 || days.length > 0 || highlights.length > 0) && divided}>
              <Text style={heading}>{t("detail.about")}</Text>
              <Lines items={[exp.description]} />
              {/* есть программа — «что посмотрим» не теряется, а дополняет описание */}
              {days.length > 0 && highlights.length > 0 && <View style={{ marginTop: 12 }}><Lines items={highlights} /></View>}
            </View>
          ) : null}
          {credit ? <Text style={{ marginTop: 12, ...FONT.ui, fontSize: 11, color: c.muted }}>{credit}</Text> : null}
          <View style={divided}>
            <Text style={heading}>{t(self ? "detail.start" : "detail.meeting")}</Text>
            <Lines items={[exp.meeting].filter(Boolean)} />
            {/* у «Подобрать гида» точка — центр города, место встречи ещё не выбрано: карты нет */}
            {exp.lat != null && exp.lng != null && !isGuideRequest(raw) && (
              <Pressable accessibilityRole="button" accessibilityLabel={t("detail.openMap")} onPress={() => showOnMap(raw, exp.title)} style={{ marginTop: 14 }}>
                {focused && <MiniMap lat={exp.lat} lng={exp.lng} label={exp.place} zoom={raw.category === "trips" ? 10 : 15} />}
                {!focused && <View style={{ height: 180 }} />}
                <View style={{ position: "absolute", right: 10, bottom: 10, height: H.chip, borderRadius: RADIUS.chip, paddingHorizontal: 14, justifyContent: "center", backgroundColor: c.card }}>
                  <Text style={{ ...FONT.bold, fontSize: 13, color: c.accentDark }}>{t("detail.openMap")}</Text>
                </View>
              </Pressable>
            )}
          </View>
          <View style={!self && exp.agencyName ? { marginTop: 28, borderTopWidth: 1, borderColor: c.line } : null}>
            {!self && exp.agencyName ? (
              <Pressable onPress={() => router.push(`/org?tour=${encodeURIComponent(raw.id)}`)} accessibilityRole="button" accessibilityLabel={t("org.open", { name: exp.agencyName })} style={({ pressed }) => ({ paddingVertical: 16, borderBottomWidth: 1, borderColor: c.line, opacity: pressed ? 0.7 : 1 })}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  {raw.agencyLogo ? (
                    <Image source={raw.agencyLogo} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
                  ) : (
                    <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.solid, alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ ...FONT.display, fontSize: 22, color: c.onSolid }}>{exp.agencyName.slice(0, 1)}</Text>
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{exp.agencyName}</Text>
                    {raw.agencyVerified ? (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <BadgeCheck color={c.success} size={14} />
                        <Text style={[muted, { color: c.success }]}>{t("label.verified")}</Text>
                      </View>
                    ) : (
                      <Text style={muted}>{t("detail.fromSite")}</Text>
                    )}
                  </View>
                  <ChevronRight color={c.muted2} size={18} />
                </View>
              </Pressable>
            ) : null}
          </View>
          <Text style={[heading, { marginTop: 32 }]}>{t("detail.reviews")}</Text>
          <TourReviews tourId={raw.id} />
          {!self && raw.agencyId ? (
            <Pressable accessibilityRole="button" onPress={() => (user ? setReporting({ kind: "tour", id: raw.id }) : router.push("/login?why=report"))} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start", marginTop: 12 }}>
              <Text style={{ ...FONT.bold, fontSize: 13, color: c.muted }}>{t("rep.tour")}</Text>
            </Pressable>
          ) : null}
        </View>
      </Animated.ScrollView>

      <ReportSheet target={reporting} onClose={() => setReporting(null)} />

      <SafeAreaView edges={["top"]} style={{ position: "absolute", left: 12, right: 12, top: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        {/* под кнопкой — стекло, как у сердечка: на тёмном фото стрелка иначе не видна */}
        <View style={{ borderRadius: 22, backgroundColor: c.glass }}><BackButton /></View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ borderRadius: 22, backgroundColor: c.glass }}>
            <IconButton label={t("map.poi.share")} onPress={() => (trackUse("share", home, raw.id), Share.share({ message: `${exp.title}\n${tourUrl(raw.id, lang)}` }).catch(() => {}))}>
              <Share2 color={c.ink} size={20} />
            </IconButton>
          </View>
          <SaveButton saved={saved.has(raw.id)} onPress={() => toggleSave(raw.id)} />
        </View>
      </SafeAreaView>

      <EnterView
        entering={SlideInDown.duration(320).easing(EASE_OUT).delay(150)}
        style={{ position: "absolute", left: 12, right: 12, bottom: 8 + insets.bottom, overflow: "hidden", borderRadius: 32, borderWidth: 0.5, borderColor: c.glassLens }}
      >
        <BlurView intensity={40} tint={c.dark ? "dark" : "light"} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={{ backgroundColor: c.glass, flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 20, paddingRight: 8, paddingVertical: 8 }}>
          <View style={{ flexShrink: 1 }}>
            {isEatery(raw) ? (
              <>
                <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t("price.avgCheck")}</Text>
                <Text style={{ ...FONT.heavy, fontSize: 17, color: c.ink }}>{raw.avgCheck == null ? t("price.checkSoon") : money(raw.avgCheck)}</Text>
              </>
            ) : self ? (
              <Text style={{ ...FONT.heavy, fontSize: walkFacts(raw).paid ? 15 : 22, color: c.ink }}>{priceText(raw, t)}</Text>
            ) : exp.price == null ? (
              <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{t("price.request")}</Text>
            ) : (
              <>
                {/* как на сайте: сомы крупно, вторая валюта мелко — на узком экране цена не режется */}
                <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{[t("common.from"), moneyParts(exp.price)[1]].filter(Boolean).join(" ")}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ ...FONT.heavy, fontSize: 22, color: c.ink }}>{moneyParts(exp.price)[0]}</Text>
              </>
            )}
            {!self && exp.freeCancel ? <Text style={{ ...FONT.bold, fontSize: 11, lineHeight: 14, color: c.success, marginTop: 2 }}>{t("detail.freeCancel")}</Text> : null}
          </View>
          <View style={{ flex: 1, minWidth: 140 }}>
            {self ? (
              <Button ticker title={t(inRoute ? "card.inRoute" : "card.addRoute")} onPress={(e) => {
                  if (!inRoute) flyToRoute({ from: { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }, image: raw.image });
                  toggleRoute(raw.id);
                }} />
            ) : (
              // своя страница брони у всех туров (как на сайте): есть кабинет — заявка агентству, нет — админу
              <Button title={t("detail.pickDate")} onPress={() => router.push(`/book/${encodeURIComponent(raw.id)}`)} />
            )}
          </View>
        </View>
      </EnterView>
    </View>
  );
}
