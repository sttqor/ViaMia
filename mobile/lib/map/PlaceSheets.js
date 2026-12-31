// Нижние карточки карты: место и список «рядом» — как src/MapSheets.jsx на сайте, общая логика — src/place-card.js.
// Тянутся за верхнюю часть: вверх — раскрыть, вниз — свернуть или закрыть.
import { useState } from "react";
import { FlatList, Linking, Pressable, ScrollView, Share, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { Bookmark, Camera, Clock, Globe, Lightbulb, Map as MapIcon, MapPin, PenLine, Phone, Route, Share2, Stamp, X } from "lucide-react-native";
import { C_TOUR, CAT } from "../../../src/mapStyle";
import { instaUrl, openStatus, phones, placeTags, placeUrl, statusText, telUrl, weekRows } from "../../../src/place-card";
import { safeHttp } from "../../../src/components/shared";
import { useContent } from "../../../src/content-context";
import { useSettings } from "../../../src/settings-context";
import { TIPS } from "../../../src/tips-data";
import { trackUse } from "../../../src/track";
import { twoGisPlace } from "../../../src/twogis";
import { useCheckIn } from "../../../src/useCheckIn";
import { thumb } from "../../../src/place-search";
import { writeSupport } from "../support";
import { getPosition } from "./position";
import PHOTOS from "../../../src/place-photos.json";
import { EnterView } from "../Enter";
import { spring } from "../motion";
import { FONT, RADIUS, useColors } from "../theme";

const PLACE_TIP = { mosque: "mosque-shoes", market: "bazaar-haggle" }; // у места — один совет к случаю
const SWIPE_PX = 36;
const open = (url) => Linking.openURL(url).catch(() => {}); // нет звонилки или браузера — просто ничего

function Sheet({ style, entering, exiting, full, setFull, onClose, head, children }) {
  const c = useColors();
  const { t } = useSettings();
  const y = useSharedValue(0);
  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetY([-8, 8])
    .onUpdate((e) => y.set(e.translationY * 0.25))
    .onEnd((e) => {
      if (e.translationY < -SWIPE_PX) setFull?.(true);
      else if (e.translationY > SWIPE_PX) full ? setFull(false) : onClose();
    })
    .onFinalize(() => y.set(withTiming(0, spring(320))));
  const follow = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const [pos, ...look] = style; // место на экране — снаружи, вид карточки — на том, что двигается
  const { position, left, right, bottom, ...box } = pos;
  return (
    <EnterView entering={entering} exiting={exiting} style={{ position, left, right, bottom }}>
      <Animated.View style={[box, ...look, follow]}>
        <GestureDetector gesture={pan}>
          <View style={{ gap: 8 }} collapsable={false}>
            {setFull && (
              <Pressable onPress={() => setFull(!full)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("common.details")} accessibilityState={{ expanded: full }} style={{ alignSelf: "center", marginTop: -4 }}>
                <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: c.line }} />
              </Pressable>
            )}
            {head}
          </View>
        </GestureDetector>
        {children}
      </Animated.View>
    </EnterView>
  );
}

function Head({ color, Icon, title, sub, onClose }) {
  const c = useColors();
  const { t } = useSettings();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: color }}>
        <Icon color={c.onDark} size={18} />
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ ...FONT.heavy, fontSize: 17, color: c.ink }}>{title}</Text>
        {sub ? <Text style={{ ...FONT.bold, fontSize: 13, color: c.muted }}>{sub}</Text> : null}
      </View>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t("map.poi.close")} hitSlop={4} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
        <X color={c.ink} size={18} />
      </Pressable>
    </View>
  );
}

// нет фото или не загрузилось — карточка просто без него; автор и лицензия обязательны по условиям Commons
function Photo({ place, name }) {
  const c = useColors();
  const [failed, setFailed] = useState(false);
  const photo = PHOTOS[place.id];
  if (!photo || failed) return null;
  return (
    <View style={{ height: 150, borderRadius: RADIUS.btn, overflow: "hidden", backgroundColor: c.bg2 }}>
      <Image source={photo.src} accessibilityLabel={name} contentFit="cover" onError={() => setFailed(true)} style={{ flex: 1 }} />
      <Pressable onPress={() => open(photo.page)} accessibilityRole="link" hitSlop={8} style={{ position: "absolute", right: 6, bottom: 6, maxWidth: "95%", paddingVertical: 4, paddingHorizontal: 8, borderRadius: 999, backgroundColor: c.card }}>
        <Text numberOfLines={1} style={{ ...FONT.bold, fontSize: 11, color: c.muted }}>{photo.by}</Text>
      </Pressable>
    </View>
  );
}

// круглый значок вида места или его фото — как HitIcon в src/MapSheets.jsx
export function HitIcon({ img, color, Icon }) {
  const c = useColors();
  const [failed, setFailed] = useState(false);
  if (img && !failed) return <Image source={thumb(img)} contentFit="cover" onError={() => setFailed(true)} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.bg2 }} />;
  return (
    <View style={{ width: 30, height: 30, marginHorizontal: 5, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: color }}>
      <Icon color={c.onDark} size={14} />
    </View>
  );
}

export function Status({ hours, size = 13 }) {
  const c = useColors();
  const { t, lang } = useSettings();
  const st = openStatus(hours);
  return st && <Text style={{ ...FONT.bold, fontSize: size, color: st.open ? c.success : c.muted }}>{statusText(st, t, lang)}</Text>;
}

function Row({ Icon, text, color, url, onPress }) {
  const c = useColors();
  return (
    <Pressable disabled={!url && !onPress} onPress={onPress || (() => open(url))} accessibilityRole={url || onPress ? "link" : undefined} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: url || onPress ? 32 : 0 }}>
      <Icon color={color || c.muted} size={16} />
      <Text style={{ flex: 1, ...FONT.bold, fontSize: 13, color: color || (url || onPress ? c.accentDark : c.ink) }}>{text}</Text>
    </Pressable>
  );
}

function Btn({ main, on, solid = true, Icon, label, onPress }) {
  const c = useColors();
  const color = main ? c.onDark : on ? c.accent : c.ink;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={on == null ? undefined : { selected: on }}
      style={({ pressed }) => [
        { flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingHorizontal: 14, borderRadius: RADIUS.btn, borderWidth: 1, borderColor: main || on ? c.accent : c.line, backgroundColor: main ? c.accent : c.card },
        pressed && { transform: [{ scale: 0.97 }] },
      ]}
    >
      <Icon color={color} size={16} fill={on && solid ? color : "none"} />
      <Text style={{ ...FONT.bold, fontSize: 13, color }}>{label}</Text>
    </Pressable>
  );
}

// ── карточка места ── sheet — { style, entering, exiting } от экрана карты
export function PlaceSheet({ sheet, place, name, dist, saved, been, onToggleSave, onCheckIn, onRoute, onClose }) {
  const c = useColors();
  const { t, loc, lang } = useSettings();
  const { city } = useContent();
  const { height } = useWindowDimensions();
  const [full, setFull] = useState(false);
  const { note, checkIn } = useCheckIn({ place, been, onMark: onCheckIn, getPosition });
  const cat = CAT[place.cat];
  const tels = phones(place);
  const insta = instaUrl(place);
  const web = safeHttp(place.web);
  const tags = placeTags(place);
  const week = weekRows(place.hours, lang);
  const tip = TIPS.find((x) => x.id === PLACE_TIP[place.cat]);
  return (
    <Sheet {...sheet} full={full} setFull={setFull} onClose={onClose} head={<Head color={cat.color} Icon={cat.Icon} title={name} sub={[t(`map.cat.${place.cat}`), dist].filter(Boolean).join(" · ")} onClose={onClose} />}>
      <Photo place={place} name={name} />
      {openStatus(place.hours) && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Clock color={c.muted} size={14} />
          <Status hours={place.hours} />
        </View>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
        <Btn main Icon={Route} label={t("map.poi.route")} onPress={onRoute} />
        {tels[0] && <Btn Icon={Phone} label={t("map.poi.call")} onPress={() => open(telUrl(tels[0]))} />}
        <Btn on={saved} Icon={Bookmark} label={t(saved ? "map.poi.saved" : "common.save")} onPress={onToggleSave} />
        <Btn on={been} solid={false} Icon={Stamp} label={t(been ? "map.poi.beenOn" : "map.poi.been")} onPress={checkIn} />
        <Btn Icon={Share2} label={t("map.poi.share")} onPress={() => (trackUse("share", city.id, place.id), Share.share({ message: `${name}\n${placeUrl(place)}` }).catch(() => {}))} />
        <Btn Icon={MapIcon} label={t("map.poi.open2gis")} onPress={() => open(twoGisPlace(place.lat, place.lng))} />
      </ScrollView>
      {note && <Row Icon={MapPin} text={t(note)} />}
      {full && (
        <ScrollView style={{ maxHeight: height * 0.38, borderTopWidth: 1, borderTopColor: c.line }} contentContainerStyle={{ gap: 12, paddingTop: 12 }}>
          {place.addr ? <Row Icon={MapPin} text={place.addr} /> : null}
          {week.length > 0 ? (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Clock color={c.muted} size={16} />
              <View style={{ gap: 4 }}>
                {week.map((r) => (
                  <View key={r.days} style={{ flexDirection: "row", gap: 12 }}>
                    <Text style={{ minWidth: 52, ...FONT.bold, fontSize: 13, color: c.muted }}>{r.days}</Text>
                    <Text style={{ ...FONT.bold, fontSize: 13, color: c.ink }}>{r.text || t("map.open.dayOff")}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : place.hours ? (
            <Row Icon={Clock} text={place.hours} />
          ) : null}
          {tels.map((x) => (
            <Row key={x} Icon={Phone} text={x} url={telUrl(x)} />
          ))}
          {web && <Row Icon={Globe} text={web.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]} url={web} />}
          {insta && <Row Icon={Camera} text={`@${place.insta}`} url={insta} />}
          {tags.length > 0 && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {tags.map((k) => (
                <Text key={k} style={{ paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, overflow: "hidden", backgroundColor: c.bg2, color: c.ink, ...FONT.bold, fontSize: 11 }}>{t(k)}</Text>
              ))}
            </View>
          )}
          {tip && <Row Icon={Lightbulb} color={c.accentDark} text={loc(tip).title} />}
          <Row Icon={PenLine} text={t("map.poi.fix")} onPress={() => writeSupport(`${t("map.poi.fixMail", { name })} · ${place.id}`)} />
        </ScrollView>
      )}
    </Sheet>
  );
}

// ── список «рядом» ──
export function PlaceList({ sheet, cat, places, placeName, distOf, onPick, onRoute, onClose }) {
  const c = useColors();
  const { t, plural } = useSettings();
  const { height } = useWindowDimensions();
  const [full, setFull] = useState(false);
  const one = CAT[cat];
  return (
    <Sheet {...sheet} full={full} setFull={setFull} onClose={onClose} head={<Head color={one?.color || C_TOUR} Icon={one?.Icon || MapPin} title={one ? t(`map.cat.${cat}`) : t("map.near")} sub={one && plural("pl.places", places.length)} onClose={onClose} />}>
      <FlatList
        data={places}
        keyExtractor={(p) => p.id}
        style={{ height: height * (full ? 0.6 : 0.34), marginHorizontal: -6 }}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: c.line }} />}
        ListEmptyComponent={cat === "saved" ? <Text style={{ padding: 6, ...FONT.ui, fontSize: 13, color: c.muted }}>{t("saved.emptyText")}</Text> : null}
        renderItem={({ item: p }) => {
          const pc = CAT[p.cat];
          return (
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Pressable onPress={() => onPick(p)} style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 6, backgroundColor: pressed ? c.bg2 : "transparent" })}>
                <HitIcon key={p.id} img={p.img || PHOTOS[p.id]?.src} color={pc.color} Icon={pc.Icon} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ ...FONT.bold, fontSize: 13, color: c.ink }}>{placeName(p)}</Text>
                  <Text numberOfLines={1} style={{ ...FONT.bold, fontSize: 11, color: c.muted }}>{[cat !== p.cat && t(`map.cat.${p.cat}`), distOf(p), p.addr].filter(Boolean).join(" · ") || t(`map.cat.${p.cat}`)}</Text>
                  <Status hours={p.hours} size={12} />
                </View>
              </Pressable>
              <Pressable onPress={() => onRoute(p)} accessibilityRole="button" accessibilityLabel={`${t("map.poi.route")}: ${placeName(p)}`} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                <Route color={c.accent} size={18} />
              </Pressable>
            </View>
          );
        }}
      />
    </Sheet>
  );
}
