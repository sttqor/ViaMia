// «Туристы рядом» на карте телефона — как NearbyLayer в src/NearbyLayer.jsx (логика общая: src/useNearby.js).
// NearbyMarkers — внутри <Map>; NearbySheet — карточки «включить / выключить» и «человек».
import { Pressable, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { Image } from "expo-image";
import { Marker } from "@maplibre/maplibre-react-native";
import { MessageCircle, Route, Users, X } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { distanceM } from "../../../src/twogis";
import { FONT, H, useColors } from "../theme";

export function Avatar({ p, size = 40 }) {
  const c = useColors();
  const box = { width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: c.accent, backgroundColor: c.card, alignItems: "center", justifyContent: "center", overflow: "hidden" };
  return (
    <View style={box}>
      {p.avatar_url ? (
        <Image source={p.avatar_url} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      ) : (
        <Text style={{ fontFamily: FONT.heavy, fontSize: 16, color: c.ink }}>{(p.name || "?").slice(0, 1).toUpperCase()}</Text>
      )}
    </View>
  );
}

export function NearbyMarkers({ people, onPick }) {
  return people.map((p) => (
    <Marker key={p.user_id} id={`near-${p.user_id}`} lngLat={[p.lng, p.lat]} onPress={() => onPick(p)} accessible accessibilityRole="button" accessibilityLabel={p.name || "?"}>
      <Avatar p={p} />
    </Marker>
  ));
}

export function NearbyChatButton({ unread, onPress }) {
  const c = useColors();
  const { t } = useSettings();
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={t("near.chat")}
      style={({ pressed }) => [
        { width: H.iconBtn, height: H.iconBtn, borderRadius: H.iconBtn / 2, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.line, backgroundColor: c.card, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 9, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
        pressed && { transform: [{ scale: 0.94 }] },
      ]}
    >
      <MessageCircle color={c.ink} size={18} />
      {unread > 0 ? (
        <View style={{ position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: c.accent }}>
          <Text style={{ fontFamily: FONT.heavy, fontSize: 11, color: c.onDark }}>{unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function NearbyButton({ on, count, onPress }) {
  const c = useColors();
  const { t } = useSettings();
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={t("near.button")}
      accessibilityState={{ selected: on }}
      style={({ pressed }) => [
        { width: H.iconBtn, height: H.iconBtn, borderRadius: H.iconBtn / 2, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accent : c.card },
        pressed && { transform: [{ scale: 0.94 }] },
      ]}
    >
      <Users color={on ? c.onDark : c.ink} size={18} />
      {on && count > 0 ? (
        <View style={{ position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: c.solid }}>
          <Text style={{ fontFamily: FONT.heavy, fontSize: 11, color: c.onSolid }}>{count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// ask — карточка включения; person — выбранный человек. style/btn — те же, что у карточек карты.
export function NearbySheet({ ask, person, on, count, me, geoErr, checking, onClose, onStart, onStop, onRoute, onWrite, style, btn, entering, exiting }) {
  const c = useColors();
  const { t } = useSettings();
  const close = (
    <Pressable onPress={onClose} accessibilityLabel={t("map.poi.close")} hitSlop={4} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
      <X color={c.ink} size={18} />
    </Pressable>
  );
  const title = { fontFamily: FONT.heavy, fontSize: 15, color: c.ink };
  const sub = { fontFamily: FONT.bold, fontSize: 13, color: c.muted };

  if (ask) {
    return (
      <Animated.View key="near-ask" entering={entering} exiting={exiting} style={style}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: c.accent }}>
            <Users color={c.onDark} size={18} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={title}>{t("near.title")}</Text>
            <Text style={sub}>{t(on ? "near.onNow" : "near.sub")}</Text>
          </View>
          {close}
        </View>
        <Text style={sub}>{t(on ? (count ? "near.seeing" : "near.nobody") : "near.explain")}</Text>
        {!on && <Text style={sub}>{t("near.photoTip")}</Text>}
        {geoErr && !on && <Text accessibilityRole="alert" style={[sub, { color: c.accentDark }]}>{t("near.needGeo")}</Text>}
        <Pressable onPress={on ? onStop : onStart} disabled={checking} style={({ pressed }) => [btn(!on), { height: H.btn }, pressed && { transform: [{ scale: 0.97 }] }]}>
          <Text style={{ fontFamily: FONT.heavy, fontSize: 15, color: on ? c.ink : c.onDark }}>{t(on ? "near.off" : "near.on")}</Text>
        </Pressable>
      </Animated.View>
    );
  }
  if (!person) return null;
  const away = me ? distanceM(me, [person.lng, person.lat]) : null;
  return (
    <Animated.View key={person.user_id} entering={entering} exiting={exiting} style={style}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar p={person} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={title}>{person.name || t("near.anon")}</Text>
          <Text style={sub}>{away != null ? t("near.away", { n: Math.max(100, Math.round(away / 100) * 100) }) : t("near.approx")}</Text>
        </View>
        {close}
      </View>
      <Text style={sub}>{t("near.approx")}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable onPress={onWrite} style={({ pressed }) => [btn(true), pressed && { transform: [{ scale: 0.97 }] }]}>
          <MessageCircle color={c.onDark} size={16} />
          <Text style={{ fontFamily: FONT.bold, fontSize: 13, color: c.onDark }}>{t("near.write")}</Text>
        </Pressable>
        <Pressable onPress={onRoute} style={({ pressed }) => [btn(false), pressed && { transform: [{ scale: 0.97 }] }]}>
          <Route color={c.ink} size={16} />
          <Text style={{ fontFamily: FONT.bold, fontSize: 13, color: c.ink }}>{t("near.walkTo")}</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}
