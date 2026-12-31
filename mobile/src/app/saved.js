import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import Animated from "react-native-reanimated";
import { Heart, Map as MapIcon, Route as RouteIcon, Search, Undo2, X } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useContent } from "../../../src/content-context";
import { CATEGORIES } from "../../../src/data";
import { usePlaces } from "../../../src/places";
import { CAT } from "../../../src/mapStyle";
import { placeName, savedPlaceId, savedPlaces } from "../../../src/place-card";
import { useStore } from "../../lib/store";
import { flyToRoute } from "../../lib/fly";
import { ChipRow, Empty, PressScale, TourCard } from "../../lib/ui";
import { ScreenHead } from "../../lib/Screen";
import { Toast } from "../../lib/Toast";
import { enterRow, fadeIn } from "../../lib/motion";
import { listLayout, rowExit } from "../../lib/lists/listMotion";
import { FONT, H, RADIUS, cardBox, useColors } from "../../lib/theme";
import { EnterView } from "../../lib/Enter";

function Act({ Icon, title, onPress }) {
  const c = useColors();
  return (
    <PressScale accessibilityRole="button" onPress={onPress} style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minHeight: H.btn, paddingHorizontal: 12, borderRadius: H.btn / 2, backgroundColor: c.fill }}>
      <Icon color={c.ink} size={16} />
      <Text style={{ flexShrink: 1, ...FONT.heavy, fontSize: 13, color: c.ink }}>{title}</Text>
    </PressScale>
  );
}

// избранное — как src/views/SavedView.jsx: чипы категорий, «вернуть» в плашке, перестановка и уход строк
export default function SavedScreen() {
  const { t, loc, lang, plural } = useSettings();
  const { byId, cities } = useContent();
  const allPlaces = usePlaces(cities);
  const { saved, routeIds, setRouteIds, toggleSave } = useStore();
  const c = useColors();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [undoId, setUndoId] = useState(null);
  const hideUndo = useCallback(() => setUndoId(null), []);

  // сердечко в карточке само снимает избранное — по исчезнувшему id показываем плашку
  const prev = useRef(saved);
  useEffect(() => {
    const gone = [...prev.current].find((id) => !saved.has(id));
    if (gone) setUndoId(gone);
    prev.current = saved;
  }, [saved]);

  const items = [...saved].map(byId).filter(Boolean);
  const places = savedPlaces(saved, allPlaces);
  const cats = CATEGORIES.filter((x) => x.id === "all" || items.some((e) => e.category === x.id));
  const active = cats.some((x) => x.id === category) ? category : "all";
  const q = query.trim().toLowerCase();
  const list = items.filter((raw) => {
    if (active !== "all" && raw.category !== active) return false;
    if (!q) return true;
    const e = loc(raw);
    return `${e.title} ${e.place} ${e.type} ${raw.title} ${raw.place} ${raw.agencyName || ""}`.toLowerCase().includes(q);
  });
  const notInRoute = items.filter((e) => !routeIds.includes(e.id));
  const allToRoute = (e) => {
    const from = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
    notInRoute.slice(0, 4).forEach((x, i) => flyToRoute({ from, image: x.image, delay: i * 0.08 }));
    setRouteIds([...routeIds, ...notInRoute.map((x) => x.id)]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHead title={t("saved.title")} subtitle={plural("pl.places", items.length + places.length)} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 14, paddingBottom: 96 }}>
        {items.length + places.length > 0 && (
          <EnterView entering={fadeIn()} style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingBottom: 14 }}>
            <Act Icon={MapIcon} title={t("tours.onMap")} onPress={() => router.navigate({ pathname: "/map", params: { saved: String(Date.now()) } })} />
            {notInRoute.length > 0 && <Act Icon={RouteIcon} title={t("saved.allToRoute")} onPress={allToRoute} />}
          </EnterView>
        )}
        {places.length > 0 && (
          <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 8 }}>
            <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{t("saved.places")}</Text>
            {places.map((p) => {
              const { Icon, color } = CAT[p.cat];
              return (
                <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 8, paddingLeft: 12, ...cardBox(c) }}>
                  <Pressable onPress={() => router.navigate({ pathname: "/map", params: { place: p.id } })} accessibilityRole="button" style={{ flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: color }}>
                      <Icon color={c.onDark} size={16} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ ...FONT.heavy, fontSize: 13, color: c.ink }}>{placeName(p, lang) || t("map.poi.noName")}</Text>
                      <Text numberOfLines={1} style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{p.addr || t(`map.cat.${p.cat}`)}</Text>
                    </View>
                  </Pressable>
                  <Pressable onPress={() => toggleSave(savedPlaceId(p))} accessibilityRole="button" accessibilityLabel={t("common.unsave")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                    <X color={c.muted} size={18} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}

        {items.length === 0 && places.length > 0 ? null : items.length === 0 ? (
          <EnterView entering={enterRow(0)} style={{ paddingHorizontal: 16 }}>
            <Empty Icon={Heart} title={t("saved.emptyTitle")} text={t("saved.emptyText")} action={t("profile.seeTours")} onAction={() => router.navigate("/tours")} />
          </EnterView>
        ) : (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: H.btn, marginHorizontal: 16, marginBottom: 12, paddingHorizontal: 14, borderRadius: RADIUS.btn, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.bg }}>
              <Search color={c.muted2} size={18} />
              <TextInput value={query} onChangeText={setQuery} placeholder={t("saved.search")} accessibilityLabel={t("saved.search")} placeholderTextColor={c.muted} style={{ flex: 1, ...FONT.ui, fontSize: 15, color: c.ink }} />
            </View>
            {cats.length > 2 && <ChipRow items={cats} value={active} onChange={setCategory} />}
            <Animated.View layout={listLayout} style={{ paddingHorizontal: 16, gap: 14 }}>
              {list.map((item, i) => (
                <EnterView key={item.id} entering={enterRow(i)} exiting={rowExit} layout={listLayout}>
                  <TourCard item={item} onPress={() => router.push(`/tour/${encodeURIComponent(item.id)}`)} />
                </EnterView>
              ))}
              {list.length === 0 && (
                <View style={{ alignItems: "center", gap: 6, padding: 24, ...cardBox(c) }}>
                  <Search color={c.ink} size={32} />
                  <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{t("tours.emptyTitle")}</Text>
                  <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted, textAlign: "center" }}>{t("tours.emptyText")}</Text>
                </View>
              )}
            </Animated.View>
          </>
        )}
      </ScrollView>

      <Toast show={!!undoId} onHide={hideUndo} ms={3500}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Text style={{ flexShrink: 1, ...FONT.bold, fontSize: 13, color: c.onDark }}>{t("saved.removed")}</Text>
          <Pressable
            onPress={() => {
              toggleSave(undoId);
              setUndoId(null);
            }}
            hitSlop={8}
            style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
          >
            <Undo2 color={c.onDark} size={14} />
            <Text style={{ ...FONT.heavy, fontSize: 13, color: c.onDark }}>{t("saved.undo")}</Text>
          </Pressable>
        </View>
      </Toast>
    </View>
  );
}
