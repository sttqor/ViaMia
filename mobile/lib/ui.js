import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { EASE_IN_OUT, EASE_OUT } from "./motion";
import { Image } from "expo-image";
import { router } from "expo-router";
import { BadgeCheck, Bell, Check, ChevronLeft, Heart, Plus, Star, X } from "lucide-react-native";
import { BellSheet } from "./booking/BellSheet";
import { EventsList } from "./booking/EventsList";
import { pathMatters, pathText } from "../../src/cities";
import { useContent } from "../../src/content-context";
import { useSettings } from "../../src/settings-context";
import { durationMinutes } from "../../src/i18n";
import { priceText } from "../../src/components/shared";
import { walkFacts, walkNotes } from "../../src/tour-filter";
import { useStore } from "./store";
import { useAuth } from "../../src/auth-context";
import { fetchEvents, subscribeEvents } from "../../src/booking/booking-api";
import { FONT, H, RADIUS, cardBox, useColors } from "./theme";
import { flyToRoute } from "./fly";
import { EnterText } from "./Enter";

// нажатие «проседает» (TAP в src/components/shared.js: scale 0.97)
const APressable = Animated.createAnimatedComponent(Pressable);
export function PressScale({ style, onPressIn, onPressOut, scale = 0.97, ...rest }) {
  const s = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <APressable
      {...rest}
      onPressIn={(e) => { s.set(withTiming(scale, { duration: 120 })); onPressIn?.(e); }}
      onPressOut={(e) => { s.set(withTiming(1, { duration: 150 })); onPressOut?.(e); }}
      style={[style, anim]}
    />
  );
}

// текст, который меняется: новый въезжает снизу (Ticker в src/components/ui.jsx)
export function Ticker({ value, style }) {
  return (
    <EnterText key={String(value)} entering={FadeInDown.duration(220)} style={style}>
      {value}
    </EnterText>
  );
}

// длинная подпись (французский, кыргызский) на узком экране — две строки внутри кнопки, а не за её краем
const BTN_LABEL = { flexShrink: 1, textAlign: "center", lineHeight: 20 };

// кнопка-капсула 48 (.cta), как в iOS: основная — терракота, вторичная — серая заливка
export function Button({ title, onPress, secondary, disabled, icon, ticker }) {
  const c = useColors();
  return (
    <PressScale
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={{
        minHeight: H.btn,
        borderRadius: H.btn / 2,
        flexDirection: "row",
        gap: 8,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 18,
        backgroundColor: secondary ? c.fill : c.accent,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {icon}
      {ticker ? (
        <Ticker value={title} style={{ ...FONT.bold, ...BTN_LABEL, fontSize: 17, color: secondary ? c.ink : c.onDark }} />
      ) : (
        <Text style={{ ...FONT.bold, ...BTN_LABEL, fontSize: 17, color: secondary ? c.ink : c.onDark }}>{title}</Text>
      )}
    </PressScale>
  );
}

// звёзды — только если есть свой рейтинг
export function StarRow({ rating }) {
  const c = useColors();
  if (rating == null) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Star color={c.gold} fill={c.gold} size={14} />
      <Text style={{ ...FONT.heavy, fontSize: 13, color: c.ink }}>{rating.toFixed(1)}</Text>
    </View>
  );
}

// метка «сам · бесплатно» / «с гидом · агентство» (.mode-label)
export function ModeLabel({ self, verified, children }) {
  const c = useColors();
  const color = self ? c.success : c.accentDark;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 22, paddingHorizontal: 9, borderRadius: RADIUS.chip, backgroundColor: self ? c.successBg : c.accentGlow, flexShrink: 1 }}>
      {verified && <BadgeCheck color={color} size={13} />}
      <Text numberOfLines={1} style={{ ...FONT.heavy, fontSize: 11, color, flexShrink: 1 }}>{children}</Text>
    </View>
  );
}

// карточка тура — как ExperienceCard в src/components/ui.jsx (каталог и избранное)
export function TourCard({ item: raw, onPress }) {
  const { t, loc, moneyParts, fmtDuration } = useSettings();
  const { city, cityName } = useContent();
  const { saved, routeIds, toggleSave, toggleRoute } = useStore();
  const c = useColors();
  const e = loc(raw);
  const inRoute = routeIds.includes(raw.id);
  const price = !e.selfGuided && e.price != null ? moneyParts(e.price) : null;
  return (
    <View style={cardBox(c)}>
      <View style={{ borderRadius: RADIUS.card, overflow: "hidden" }}>
      <Pressable onPress={onPress}>
        <Image source={e.image} style={{ height: 168, backgroundColor: c.bg2 }} contentFit="cover" transition={200} />
      </Pressable>
      {e.badge ? (
        <View style={{ position: "absolute", top: 10, left: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.chip, backgroundColor: c.glass }}>
          <Text style={{ ...FONT.bold, fontSize: 11, color: c.ink }}>{e.badge}</Text>
        </View>
      ) : null}
      <View style={{ position: "absolute", top: 8, right: 8 }}>
        <SaveButton saved={saved.has(raw.id)} onPress={() => toggleSave(raw.id)} />
      </View>
      <View style={{ padding: 14 }}>
        <Text style={{ ...FONT.heavy, fontSize: 11, letterSpacing: 0.2, color: c.muted, marginBottom: 4 }}>{[fmtDuration(durationMinutes(e.duration)), ...walkNotes(raw, t)].join(" · ")}</Text>
        <Pressable onPress={onPress} accessibilityRole="button">
          <Text style={{ ...FONT.display, letterSpacing: 0, fontSize: 21, lineHeight: 24, color: c.ink, marginTop: 4, marginBottom: 8 }}>{e.title}</Text>
        </Pressable>
        {pathMatters(raw, city.id) && <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 18, color: c.muted, marginBottom: 6 }}>{pathText(raw, cityName, t)}</Text>}
        {e.selfGuided ? null : e.agencyName ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {raw.agencyVerified && <BadgeCheck color={c.success} size={14} />}
            <Text numberOfLines={1} style={{ ...FONT.heavy, fontSize: 13, color: raw.agencyVerified ? c.success : c.muted, flexShrink: 1 }}>
              {raw.agencyVerified ? `${t("label.verified")} · ${e.agencyName}` : e.agencyName}
            </Text>
          </View>
        ) : (
          <StarRow rating={e.rating} />
        )}
      </View>
      {/* отрывная линия, как у билета: бронь в приложении и есть билет */}
      <Perforation />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14 }}>
        <View style={{ flex: 1 }}>
          {price ? (
            <>
              <Text style={{ ...FONT.ui, fontSize: 11, lineHeight: 13, color: c.muted }}>{t("common.from")}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ ...FONT.display, letterSpacing: 0, fontSize: 24, lineHeight: 28, color: c.ink }}>{price[0]}</Text>
              {price[1] ? <Text style={{ ...FONT.ui, fontSize: 11, lineHeight: 13, color: c.muted }}>{price[1]}</Text> : null}
            </>
          ) : (
            <Text style={{ ...FONT.display, letterSpacing: 0, fontSize: e.selfGuided && !walkFacts(raw).paid ? 24 : 15, color: c.ink }}>{e.selfGuided ? priceText(e, t) : t("price.request")}</Text>
          )}
        </View>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={t(inRoute ? "card.inRoute" : "card.addRoute")}
          accessibilityState={{ selected: inRoute }}
          onPress={(ev) => {
            if (!inRoute) flyToRoute({ from: { x: ev.nativeEvent.pageX, y: ev.nativeEvent.pageY }, image: raw.image });
            toggleRoute(raw.id);
          }}
          style={{ width: H.iconBtn, height: H.iconBtn, borderRadius: H.iconBtn / 2, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: inRoute ? c.accent : c.line, backgroundColor: inRoute ? c.accentGlow : c.card }}
        >
          {inRoute ? <Check color={c.accentDark} size={18} /> : <Plus color={c.ink} size={18} />}
        </PressScale>
        <PressScale accessibilityRole="button" onPress={onPress} style={{ height: 44, borderRadius: 22, paddingHorizontal: 18, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ ...FONT.bold, fontSize: 15, color: c.onDark }}>{t("common.details")}</Text>
        </PressScale>
      </View>
      </View>
    </View>
  );
}

// пунктир с вырезами по краям — .exp-perf на сайте
function Perforation() {
  const c = useColors();
  const hole = { position: "absolute", top: -9, width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: c.line, backgroundColor: c.bg };
  return (
    <View style={{ height: 2 }}>
      <View style={{ position: "absolute", left: 14, right: 14, top: 0, height: 2, overflow: "hidden" }}>
        {/* android рисует пунктир только у рамки со всех сторон — лишнее прячет overflow */}
        <View style={{ height: 20, marginHorizontal: -2, borderWidth: 2, borderStyle: "dashed", borderColor: c.line }} />
      </View>
      <View style={[hole, { left: -11 }]} />
      <View style={[hole, { right: -11 }]} />
    </View>
  );
}

// круглая кнопка 44 с тонкой рамкой — .icon-btn на сайте
export function IconButton({ onPress, label, children }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{ width: H.iconBtn, height: H.iconBtn, borderRadius: H.iconBtn / 2, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}
    >
      {children}
    </Pressable>
  );
}

// сердечко 38 (.save-btn): при добавлении — короткий «прыжок»
export function SaveButton({ saved, onPress }) {
  const { t } = useSettings();
  const c = useColors();
  const s = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable
      onPress={() => {
        if (!saved) s.set(withSequence(withTiming(1.22, { duration: 140, easing: EASE_OUT }), withTiming(1, { duration: 180, easing: EASE_IN_OUT }))); // пульс подтверждения
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={t(saved ? "common.unsave" : "common.save")}
      hitSlop={6}
      style={({ pressed }) => ({ width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: c.glass, borderWidth: 0.5, borderColor: c.glassLens, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, transform: [{ scale: pressed ? 0.9 : 1 }] })}
    >
      <Animated.View style={anim}>
        <Heart color={saved ? c.accent : c.ink} fill={saved ? c.accent : "transparent"} size={18} />
      </Animated.View>
    </Pressable>
  );
}

export function BackButton() {
  const { t } = useSettings();
  const c = useColors();
  return (
    <IconButton onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} label={t("common.back")}>
      <ChevronLeft color={c.ink} size={20} />
    </IconButton>
  );
}

// пустой экран: заголовок, текст, кнопка
export function Empty({ Icon, title, text, action, onAction }) {
  const c = useColors();
  return (
    <View style={{ alignItems: "center", paddingVertical: 40, gap: 8 }}>
      {Icon ? (
        <View style={{ width: 84, height: 84, marginTop: 16, marginBottom: 10, borderRadius: 42, alignItems: "center", justifyContent: "center", backgroundColor: c.accentGlow }}>
          <Icon color={c.accent} size={34} />
        </View>
      ) : null}
      <Text style={{ ...FONT.heavy, fontSize: Icon ? 22 : 17, color: c.ink, textAlign: "center" }}>{title}</Text>
      <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted, textAlign: "center", lineHeight: 19.5 }}>{text}</Text>
      {action ? <View style={{ marginTop: 8 }}><Button title={action} onPress={onAction} /></View> : null}
    </View>
  );
}

// колокольчик с числом непрочитанных — живое обновление через Supabase Realtime (как EventsBell.jsx)
export function BellButton() {
  const { t } = useSettings();
  const { user } = useAuth();
  const c = useColors();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    let off = false;
    const load = () =>
      fetchEvents()
        .then((d) => !off && setUnread(d.filter((e) => !e.read_at).length))
        .catch(() => {});
    load();
    const unsub = subscribeEvents(`bell-${user.id}`, load);
    return () => {
      off = true;
      unsub();
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- новый объект user при обновлении токена — не повод переподписываться

  if (!user) return null;
  return (
    <>
      <IconButton
        label={t("bell.title")}
        onPress={() => {
          setUnread(0);
          setOpen(true);
        }}
      >
        <Bell color={c.ink} size={18} />
        {unread > 0 && (
          <View style={{ position: "absolute", top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ ...FONT.heavy, fontSize: 11, color: c.onDark }}>{unread}</Text>
          </View>
        )}
      </IconButton>
      {/* нижний лист с затемнением, как .bell-sheet на сайте; список живой (EventsList) */}
      <BellSheet open={open} onClose={() => setOpen(false)}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <Text style={{ ...FONT.heavy, fontSize: 17, color: c.ink }}>{t("bell.title")}</Text>
          <IconButton label={t("map.poi.close")} onPress={() => setOpen(false)}>
            <X color={c.ink} size={18} />
          </IconButton>
        </View>
        {open && <EventsList onPick={() => setOpen(false)} />}
      </BellSheet>
    </>
  );
}

// переключатель в стиле iOS (src/Segmented.jsx): ползунок переезжает (ease-in-out, растяжение в пути). options [{ value, label }]
export function Segmented({ label, value, onChange, options }) {
  const c = useColors();
  const [w, setW] = useState(0);
  const [natural, setNatural] = useState({}); // ширина подписей без сжатия
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useSharedValue(0);
  // ячейки равные; подпись не влезает даже ужатой до 80% — ячейки шире и строка листается вбок
  const slot = Math.max(w / options.length, ...options.map((o) => (natural[o.label] || 0) * 0.8 + 8));
  const scrolls = w > 0 && slot * options.length > w + 1;
  const lastSlot = useRef(0);
  const stretch = useSharedValue(1);
  useEffect(() => {
    // первый замер ширины — сразу на место, дальше — ease-in-out, в пути ползунок вытянут на 12%
    if (lastSlot.current === slot) {
      x.set(withTiming(idx * slot, { duration: 280, easing: EASE_IN_OUT }));
      stretch.set(withSequence(withTiming(1.12, { duration: 140, easing: EASE_OUT }), withTiming(1, { duration: 140, easing: EASE_IN_OUT })));
    } else x.set(idx * slot);
    lastSlot.current = slot;
  }, [idx, slot, x, stretch]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { scaleX: stretch.value }] }));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ padding: 3, borderRadius: RADIUS.chip, backgroundColor: c.card, borderWidth: 1, borderColor: c.line }}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", width: 1000, flexDirection: "row", flexWrap: "wrap", opacity: 0 }}>
        {options.map((o) => (
          <Text key={o.label} onLayout={(e) => { const { width } = e.nativeEvent.layout; setNatural((n) => (n[o.label] === width ? n : { ...n, [o.label]: width })); }} style={{ ...FONT.heavy, fontSize: 13 }}>{o.label}</Text>
        ))}
      </View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <ScrollView horizontal scrollEnabled={scrolls} showsHorizontalScrollIndicator={false}>
      <View style={{ flexDirection: "row", width: scrolls ? slot * options.length : w || undefined }}>
        {w > 0 && (
          <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, left: 0, width: slot, borderRadius: RADIUS.chip, backgroundColor: c.solid, shadowColor: c.indigo, shadowOpacity: 0.18, shadowRadius: 3, shadowOffset: { width: 0, height: 2 } }, thumb]} />
        )}
        {options.map((o) => {
          const on = value === o.value;
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={({ pressed }) => ({ flex: 1, height: H.chip, paddingHorizontal: options.length > 3 ? 2 : 8, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
              <Text numberOfLines={1} adjustsFontSizeToFit={options.length > 3} minimumFontScale={0.7} style={{ ...FONT.heavy, fontSize: 13, color: on ? c.onSolid : c.muted }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      </ScrollView>
      </View>
    </View>
  );
}

// чипы категорий: тёмная подложка переезжает к выбранному (ChipRow в src/components/ui.jsx)
export function ChipRow({ items, value, onChange }) {
  const { loc } = useSettings();
  const c = useColors();
  const [boxes, setBoxes] = useState({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const box = boxes[value];
  useEffect(() => {
    if (!box) return;
    const first = width.get() === 0;
    x.set(first ? box.x : withTiming(box.x, { duration: 280, easing: EASE_IN_OUT }));
    width.set(first ? box.width : withTiming(box.width, { duration: 280, easing: EASE_IN_OUT }));
  }, [box, x, width]);
  const thumb = useAnimatedStyle(() => ({ width: width.value, transform: [{ translateX: x.value }] }));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 }}>
      {box && <Animated.View style={[{ position: "absolute", left: 0, top: 4, height: H.chip, borderRadius: RADIUS.chip, backgroundColor: c.solid }, thumb]} />}
      {items.map((cat) => {
        const on = value === cat.id;
        return (
          <PressScale
            key={cat.id}
            onPress={() => onChange(cat.id)}
            onLayout={(e) => {
              const { x: bx, width: bw } = e.nativeEvent.layout;
              setBoxes((b) => (b[cat.id]?.x === bx && b[cat.id]?.width === bw ? b : { ...b, [cat.id]: { x: bx, width: bw } }));
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={{ height: H.chip, borderRadius: RADIUS.chip, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1.5, borderColor: on ? c.solid : "transparent", backgroundColor: on ? (box ? "transparent" : c.solid) : c.fill }}
          >
            <cat.Icon color={on ? c.onSolid : c.ink} size={14} />
            <Text style={{ ...FONT.heavy, fontSize: 13, color: on ? c.onSolid : c.ink }}>{loc(cat).label}</Text>
          </PressScale>
        );
      })}
    </ScrollView>
  );
}
