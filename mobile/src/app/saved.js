import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Search, Undo2, X } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useContent } from "../../../src/content-context";
import { CATEGORIES } from "../../../src/data";
import PLACES from "../../../src/places-osm.json";
import { fallbackOf } from "../../../src/i18n";
import { CAT } from "../../../src/mapStyle";
import { savedPlaceId, savedPlaces } from "../../../src/place-card";
import { useStore } from "../../lib/store";
import { flyToRoute } from "../../lib/fly";
import { BackButton, Button, ChipRow, Empty, TourCard } from "../../lib/ui";
import { Toast } from "../../lib/Toast";
import { enterRow, fadeIn } from "../../lib/motion";
import { listLayout, rowExit } from "../../lib/lists/listMotion";
import { FONT, RADIUS, useColors } from "../../lib/theme";
import { EnterView } from "../../lib/Enter";

// избранное — как src/views/SavedView.jsx: чипы категорий, «вернуть» в плашке, перестановка и уход строк
export default function SavedScreen() {
  const { t, lang, plural } = useSettings();
  const { byId } = useContent();
  const { saved, routeIds, setRouteIds, toggleSave } = useStore();
  const c = useColors();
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
  const places = savedPlaces(saved, PLACES);
  const cats = CATEGORIES.filter((x) => x.id === "all" || items.some((e) => e.category === x.id));
  const active = cats.some((x) => x.id === category) ? category : "all";
  const list = items.filter((e) => active === "all" || e.category === active);
  const notInRoute = items.filter((e) => !routeIds.includes(e.id));
  const allToRoute = (e) => {
    const from = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
    notInRoute.slice(0, 4).forEach((x, i) => flyToRoute({ from, image: x.image, delay: i * 0.08 }));
    setRouteIds([...routeIds, ...notInRoute.map((x) => x.id)]);
  };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 96 }}>
        <View style={{ padding: 16, gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <BackButton />
            <View style={{ flex: 1 }}>
              <Text style={{ ...FONT.display, fontSize: 28, color: c.ink }}>{t("saved.title")}</Text>
              <Text style={{ ...FONT.ui, fontSize: 12, color: c.muted }}>{plural("pl.places", items.length + places.length)}</Text>
            </View>
          </View>
          {notInRoute.length > 0 && (
            <EnterView entering={fadeIn()}>
              <Button secondary title={t("saved.allToRoute")} onPress={allToRoute} />
            </EnterView>
          )}
        </View>

        {places.length > 0 && (
          <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 8 }}>
            <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{t("saved.places")}</Text>
            {places.map((p) => {
              const { Icon, color } = CAT[p.cat];
              return (
                <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 8, paddingLeft: 12, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
                  <Pressable onPress={() => router.navigate({ pathname: "/map", params: { place: p.id } })} accessibilityRole="button" style={{ flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: color }}>
                      <Icon color={c.onDark} size={16} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ ...FONT.heavy, fontSize: 14, color: c.ink }}>{(fallbackOf(lang) === "ru" ? p.name : p.name_en || p.name) || t("map.poi.noName")}</Text>
                      <Text numberOfLines={1} style={{ ...FONT.ui, fontSize: 12, color: c.muted }}>{p.addr || t(`map.cat.${p.cat}`)}</Text>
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
            <Empty title={t("saved.emptyTitle")} text={t("saved.emptyText")} action={t("profile.seeTours")} onAction={() => router.navigate("/tours")} />
          </EnterView>
        ) : (
          <>
            {cats.length > 2 && <ChipRow items={cats} value={active} onChange={setCategory} />}
            <Animated.View layout={listLayout} style={{ paddingHorizontal: 16, gap: 14 }}>
              {list.map((item, i) => (
                <EnterView key={item.id} entering={enterRow(i)} exiting={rowExit} layout={listLayout}>
                  <TourCard item={item} onPress={() => router.push(`/tour/${encodeURIComponent(item.id)}`)} />
                </EnterView>
              ))}
              {list.length === 0 && (
                <View style={{ alignItems: "center", gap: 6, padding: 24, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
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
    </SafeAreaView>
  );
}
