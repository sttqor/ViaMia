import { useMemo, useRef, useState } from "react";
import { Pressable, Share, Text, View } from "react-native";
import { router, useLocalSearchParams, useScrollToTop } from "expo-router";
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition, ZoomIn } from "react-native-reanimated";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronDown, ChevronUp, Clock, Compass, MapPin, MoreHorizontal, Route as RouteIcon, Share2, Trash2 } from "lucide-react-native";
import { useContent } from "../../../../src/content-context";
import { useSettings } from "../../../../src/settings-context";
import { planRoute } from "../../../../src/route-plan";
import { readyDays } from "../../../../src/day-plan";
import { DayCard } from "../../../lib/DayCard";
import { TakeDay } from "../../../lib/route/TakeDay";
import { closedNote } from "../../../../src/walk-hours";
import { dayUrl } from "../../../../src/place-card";
import { trackUse } from "../../../../src/track";
import { useLinkedDay } from "../../../../src/useLinkedDay";
import { bookableInRoute } from "../../../../src/guided-route";
import { useStore } from "../../../lib/store";
import { Button, Ticker } from "../../../lib/ui";
import { GuidedRoute } from "../../../lib/route/GuidedRoute";
import { FONT, RADIUS, cardBox, useColors } from "../../../lib/theme";
import { EASE_IN_OUT } from "../../../lib/motion";
import { ModeHead, ModeScreen } from "../../../lib/ModeScreen";
import { ErrorView, Loader, TundukBg } from "../../../lib/Status";
import { EnterText, EnterView } from "../../../lib/Enter";

const SPRING_LAYOUT = LinearTransition.duration(280).easing(EASE_IN_OUT); // перестановка — ease-in-out, без отскока

// пунктир между точками (в RN у одной стороны рамки dashed не рисуется)
function DashedLine({ color }) {
  return (
    <View style={{ flex: 1, width: 2, marginTop: 2, overflow: "hidden" }}>
      {/* абсолютно, чтобы черточки не растягивали строку */}
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, gap: 4 }}>
        {Array.from({ length: 40 }, (_, i) => (
          <View key={i} style={{ height: 5, backgroundColor: color }} />
        ))}
      </View>
    </View>
  );
}

// меню «…» у точки: выше / ниже / удалить (PlaceMenu в src/views/RouteView.jsx)
function PlaceMenu({ open, onToggle, canUp, canDown, onUp, onDown, onRemove }) {
  const { t } = useSettings();
  const c = useColors();
  const item = (Icon, label, onPress, disabled, danger) => (
    <Pressable
      key={label}
      accessibilityRole="menuitem"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: pressed ? c.bg2 : "transparent", opacity: disabled ? 0.35 : 1 })}
    >
      <Icon color={danger ? c.accentDark : c.ink} size={16} />
      <Text style={{ ...FONT.bold, fontSize: 13, color: danger ? c.accentDark : c.ink }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ margin: -6, marginLeft: 0, marginBottom: 0 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("route.more")}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" }}
      >
        <MoreHorizontal color={c.muted} size={18} />
      </Pressable>
      {open && (
        <EnterView
          entering={ZoomIn.duration(150)}
          exiting={FadeOut.duration(150)}
          accessibilityRole="menu"
          style={{ position: "absolute", top: 48, right: 0, minWidth: 176, padding: 6, borderRadius: RADIUS.btn, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, shadowColor: "#000", shadowOpacity: c.dark ? 0.45 : 0.12, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 12 }}
        >
          {item(ChevronUp, t("route.up"), onUp, !canUp)}
          {item(ChevronDown, t("route.down"), onDown, !canDown)}
          {item(Trash2, t("route.remove"), onRemove, false, true)}
        </EnterView>
      )}
    </View>
  );
}

// маршрут дня — как src/views/RouteView.jsx: итоги, таймлайн со временем, меню «…», навигация
export default function RouteScreen() {
  const { t, loc, plural, fmtDuration, fmtDistance } = useSettings();
  const { cityRoute: items, routeIds, setRouteIds, bookings } = useStore();
  const { city, cityTours, selfTours, toursStatus, reload } = useContent();
  // день по ссылке (+native-intent.js) — сверху, пока его не взяли
  const { day: link } = useLocalSearchParams();
  const linkedDay = useLinkedDay(useMemo(() => (link ? String(link).split(",") : []), [link]));
  // готовые дни; тот, что уже весь в маршруте, не предлагаем
  const days = useMemo(() => readyDays(selfTours), [selfTours]);
  const taken = (day) => day.every((x) => items.some((r) => r.id === x.id));
  const offer = days.map((day, i) => ({ day, n: i + 1 })).filter(({ day }) => !taken(day));
  const noTours = bookings.length === 0 && !cityTours.some((x) => !x.selfGuided); // «Скоро» — только когда каталог ответил
  const toBook = bookableInRoute(bookings, items).length; // 2 и больше — одна кнопка на все (book-all.js)
  const c = useColors();
  const insets = useSafeAreaInsets();
  const scroll = useRef(null);
  useScrollToTop(scroll);
  const [expandedId, setExpandedId] = useState(null);
  const [menuId, setMenuId] = useState(null);
  const headFace = { ...FONT.display, fontSize: 22, lineHeight: 26.4, color: c.ink };

  const { legs, totalKm, totalMin, mins, times } = planRoute(items);
  const byCar = legs.some((x) => x.car);

  // меняем полный список id: туров, которых пока нет в каталоге (он ещё из кэша), не теряем
  const move = (i, d) => {
    const a = routeIds.indexOf(items[i].id);
    const b = routeIds.indexOf(items[i + d].id);
    const next = [...routeIds];
    [next[a], next[b]] = [next[b], next[a]];
    setRouteIds(next);
  };
  const remove = (id) => setRouteIds(routeIds.filter((x) => x !== id));
  const act = (fn) => () => {
    fn();
    setMenuId(null);
  };
  const goTours = () => router.navigate("/tours");
  const shareDay = () => {
    trackUse("share", city.id, "day");
    Share.share({ message: `${items.map((x) => loc(x).title).join(" → ")}\n${dayUrl(items.map((x) => x.id))}` }).catch(() => {});
  };

  const stat = (Icon, value, label) => (
    <View style={{ flex: 1, alignItems: "center", gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5, overflow: "hidden" }}>
        <Icon color={c.accent} size={16} />
        <Ticker value={value} style={{ ...FONT.heavy, fontSize: 15, color: c.ink }} />
      </View>
      <Text style={{ ...FONT.bold, fontSize: 11, letterSpacing: 0.44, textTransform: "uppercase", color: c.muted }}>{label}</Text>
    </View>
  );
  const divider = <View style={{ width: 1, alignSelf: "stretch", marginVertical: 2, backgroundColor: c.line }} />;

  const self = (
    <>
        {!taken(linkedDay) && (
          <View style={{ paddingTop: 12, paddingHorizontal: 16 }}>
            <DayCard day={linkedDay} title={t("day.linked")} onTaken={() => router.setParams({ day: undefined })} />
          </View>
        )}
        <View style={{ paddingVertical: 12, paddingHorizontal: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 6, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
            {stat(MapPin, items.length === 0 ? t("unit.km", { n: 0 }) : fmtDistance(totalKm), t(byCar ? "route.way" : "route.walk"))}
            {divider}
            {stat(Clock, fmtDuration(items.length === 0 ? 0 : totalMin), t("route.time"))}
            {divider}
            {stat(RouteIcon, items.length, t("route.points"))}
          </View>
        </View>

        <View style={{ paddingHorizontal: 16, paddingBottom: 20 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <Text style={{ ...FONT.bold, fontSize: 17, color: c.ink }}>{t("route.listTitle")}</Text>
            <Pressable onPress={goTours} style={{ minHeight: 44, paddingHorizontal: 4, justifyContent: "center" }}>
              <Text style={{ ...FONT.heavy, fontSize: 13, color: c.accentDark }}>{t("route.addPlace")}</Text>
            </Pressable>
          </View>

          {items.length === 0 ? (
            <EnterView entering={FadeInDown.duration(300)} style={{ alignItems: "center", paddingVertical: 36, paddingHorizontal: 20, ...cardBox(c) }}>
              <EnterView entering={FadeIn.duration(280).delay(100)}>
                <Compass color={c.accent} size={40} />
              </EnterView>
              <Text style={{ ...FONT.heavy, fontSize: 17, color: c.ink, marginTop: 12, marginBottom: 6 }}>{t("route.emptyTitle")}</Text>
              <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 19, color: c.muted, textAlign: "center", marginBottom: 16 }}>{t("route.emptyText")}</Text>
              <View style={{ alignSelf: "stretch" }}>
                <Button title={t("route.goTours")} onPress={goTours} />
              </View>
            </EnterView>
          ) : (
            <>
              <View>
                {menuId && <Pressable style={{ position: "absolute", top: -1000, bottom: -1000, left: -16, right: -16, zIndex: 4 }} onPress={() => setMenuId(null)} />}
                {items.map((raw, idx) => {
                  const item = loc(raw);
                  const isOpen = expandedId === raw.id;
                  const menuOpen = menuId === raw.id;
                  const leg = legs[idx];
                  return (
                    <EnterView
                      key={raw.id}
                      layout={SPRING_LAYOUT}
                      entering={FadeIn.duration(200)}
                      exiting={FadeOut.duration(150)}
                      style={{ flexDirection: "row", gap: 10, zIndex: menuOpen ? 5 : 0, elevation: menuOpen ? 12 : 0 }}
                    >
                      <View style={{ width: 46, alignItems: "center", paddingTop: 4 }}>
                        <Text style={{ ...FONT.heavy, fontSize: 11, color: c.inkSoft, marginBottom: 6 }}>{times[idx]}</Text>
                        <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: c.accent, backgroundColor: c.card }} />
                        {idx < items.length - 1 && <DashedLine color={c.line} />}
                      </View>

                      <View style={{ flex: 1, padding: 12, marginBottom: 14, ...cardBox(c) }}>
                        {idx > 0 && (
                          <Text style={{ ...FONT.bold, fontSize: 11, color: c.accentDark, marginTop: -2, marginBottom: 8 }}>{t(leg.car ? "route.legCar" : "route.leg", { dist: fmtDistance(leg.km) })}</Text>
                        )}
                        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                          <Image source={item.image?.replace("/960px-", "/250px-")} style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={{ ...FONT.heavy, fontSize: 15, lineHeight: 18.75, color: c.ink }}>{item.title}</Text>
                            <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted, marginTop: 2, marginBottom: 4 }}>{`${item.type} · ${item.place}`}</Text>
                            {closedNote(raw, mins[idx], t) && <Text style={{ ...FONT.bold, fontSize: 11, color: c.accentDark, marginBottom: 4 }}>{closedNote(raw, mins[idx], t)}</Text>}
                            {isOpen && (
                              <EnterText entering={FadeIn.duration(250)} exiting={FadeOut.duration(150)} style={{ ...FONT.ui, fontSize: 13, lineHeight: 19.5, color: c.inkSoft, marginBottom: 4 }}>
                                {item.description}
                              </EnterText>
                            )}
                            <Pressable onPress={() => setExpandedId(isOpen ? null : raw.id)} hitSlop={8} style={{ alignSelf: "flex-start" }}>
                              <Text style={{ ...FONT.heavy, fontSize: 13, color: c.accentDark }}>{isOpen ? t("route.hide") : t("common.details")}</Text>
                            </Pressable>
                          </View>
                          <PlaceMenu
                            open={menuOpen}
                            onToggle={() => setMenuId(menuOpen ? null : raw.id)}
                            canUp={idx > 0}
                            canDown={idx < items.length - 1}
                            onUp={act(() => move(idx, -1))}
                            onDown={act(() => move(idx, 1))}
                            onRemove={act(() => remove(raw.id))}
                          />
                        </View>
                      </View>
                    </EnterView>
                  );
                })}
              </View>
              <Animated.View layout={SPRING_LAYOUT} style={{ marginTop: 16 }}>
                <Button
                  title={t("route.navigate", { stops: plural("pl.stops", items.length) })}
                  onPress={() => router.navigate({ pathname: "/map", params: { nav: "1", ids: items.map((x) => x.id).join(",") } })}
                />
                <TakeDay items={items} />
                {items.length > 1 && (
                  <View style={{ marginTop: 12 }}>
                    <Button secondary icon={<Share2 color={c.ink} size={16} />} title={t("day.share")} onPress={shareDay} />
                  </View>
                )}
                {toBook > 1 && (
                  <View style={{ marginTop: 12 }}>
                    <Button secondary title={t("ba.open", { n: toBook })} onPress={() => router.push("/book-all")} />
                  </View>
                )}
              </Animated.View>
            </>
          )}
          {offer.length > 0 && (
            <View style={{ gap: 12, marginTop: 28 }}>
              <View style={{ gap: 4 }}>
                <Text style={{ ...FONT.bold, fontSize: 17, color: c.ink }}>{t("route.ready")}</Text>
                <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t("day.sub")}</Text>
              </View>
              {offer.map(({ day, n }) => (
                <DayCard key={n} day={day} title={t("day.n", { n })} />
              ))}
            </View>
          )}
        </View>
    </>
  );

  // «сам» и «с гидом» — две страницы рядом, листаются пальцем (lib/ModeScreen.js)
  return (
    <View style={{ flex: 1, backgroundColor: c.bgWarm }}>
      <TundukBg />
      <ModeScreen
        ref={scroll}
        inset={insets.top}
        onScrollBeginDrag={() => setMenuId(null)}
        below={(p) => (
          <View style={{ paddingTop: 18, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: c.card, borderBottomWidth: 1, borderColor: c.line }}>
            <View>
              <ModeHead p={p} i={0}>
                <Text accessibilityRole="header" style={[headFace, { marginTop: 2, marginBottom: 8 }]}>{t("route.title")}</Text>
                {items.length === 0 && <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 18, color: c.muted }}>{t("route.subtitle")}</Text>}
              </ModeHead>
              <ModeHead p={p} i={1}>
                <Text accessibilityRole="header" style={[headFace, { marginTop: 2 }]}>{t("gr.title")}</Text>
              </ModeHead>
            </View>
          </View>
        )}
        self={self}
        guided={noTours && toursStatus === "loading" ? <Loader /> : noTours && toursStatus === "error" ? <ErrorView onRetry={reload} /> : <GuidedRoute />}
      />
    </View>
  );
}
