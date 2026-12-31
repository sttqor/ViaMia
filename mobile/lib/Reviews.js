import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import Svg, { Path } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { rateAt, YURTS, yurtLift } from "../../src/rating";
import { RATE_YURT } from "../../src/ornaments";
import { useSettings } from "../../src/settings-context";
import { useAuth } from "../../src/auth-context";
import { avgRating, canReview, deleteReview, fetchReviews, saveReview } from "../../src/reviews-api";
import { ReportSheet } from "./ReportSheet";
import { FONT, RADIUS, useColors } from "./theme";
import { Button } from "./ui";

// отзывы о туре — как TourReviews в src/Reviews.jsx (данные — общий src/reviews-api.js)
// одна «звезда» — маленькая юрта (Yurt в src/Reviews.jsx)
export function Yurt({ on, size }) {
  const c = useColors();
  const main = on ? c.inkSoft : c.muted2;
  const accent = on ? c.accent : main;
  return (
    <Svg width={size} height={size} viewBox={RATE_YURT.viewBox}>
      <Path d={RATE_YURT.body} fill={on ? RATE_YURT.fill : "none"} stroke={main} strokeWidth={5} strokeLinejoin="round" />
      <Path d={RATE_YURT.band} fill="none" stroke={accent} strokeWidth={4} strokeLinecap="round" />
      <Path d={RATE_YURT.door} fill={on ? accent : "none"} stroke={accent} strokeWidth={4} strokeLinejoin="round" />
    </Svg>
  );
}

export function Stars({ value, size = 16 }) {
  return (
    <View accessible accessibilityLabel={`${value}/5`} style={{ flexDirection: "row", gap: 2 }}>
      {YURTS.map((n) => <Yurt key={n} on={n <= value} size={size} />)}
    </View>
  );
}

const BOUNCE = { stiffness: 520, damping: 13, mass: 1 };

function LiftYurt({ n, value, drag }) {
  const scale = useSharedValue(1);
  const y = useSharedValue(0);
  const calm = useReducedMotion();
  useEffect(() => {
    const to = yurtLift(n, value, drag && !calm);
    scale.set(withSpring(to.scale, BOUNCE));
    y.set(withSpring(to.y, BOUNCE));
  }, [n, value, drag, calm, scale, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: scale.value }] }));
  return (
    <Animated.View style={[{ flex: 1, alignItems: "center" }, style]}>
      <Yurt on={n <= value} size={40} />
    </Animated.View>
  );
}

// выбор оценки: палец ведёт по юртам, как по ползунку (RatePicker в src/Reviews.jsx)
export function RatePicker({ value, onPick }) {
  const { t } = useSettings();
  const [drag, setDrag] = useState(false);
  const [width, setWidth] = useState(0);
  const pick = (n) => {
    if (n === value) return;
    Haptics.selectionAsync().catch(() => {});
    onPick(n);
  };
  const move = (x) => width && pick(rateAt(x, width));
  // палец вниз — сразу волна; повёл вверх или вниз — это прокрутка экрана, ползунок отпускает
  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onBegin(() => runOnJS(setDrag)(true))
    .onUpdate((e) => runOnJS(move)(e.x))
    .onFinalize(() => runOnJS(setDrag)(false));
  const tap = Gesture.Tap().onEnd((e) => runOnJS(move)(e.x));
  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, tap)}>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t("rev.rate")}
        accessibilityValue={{ min: 1, max: 5, now: value || undefined, text: value ? `${value}/5` : "—" }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => pick(Math.min(5, Math.max(1, value + (e.nativeEvent.actionName === "increment" ? 1 : -1))))}
        style={{ flexDirection: "row", width: "100%", maxWidth: 300, paddingTop: 14, paddingBottom: 6 }}
      >
        {YURTS.map((n) => <LiftYurt key={n} n={n} value={value} drag={drag} />)}
      </View>
    </GestureDetector>
  );
}

export function ReviewItem({ r, title, onPress, onReport }) {
  const { t, fmtDate } = useSettings();
  const c = useColors();
  return (
    <Pressable disabled={!onPress} accessible={Boolean(onPress)} onPress={onPress} style={({ pressed }) => ({ padding: 14, gap: 6, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text numberOfLines={1} style={{ flex: 1, ...FONT.heavy, fontSize: 15, color: c.ink }}>{title || r.author_name || t("rev.anon")}</Text>
        <Stars value={r.rating} size={15} />
      </View>
      <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 19, color: c.inkSoft }}>{r.body}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{fmtDate(String(r.created_at).slice(0, 10))}</Text>
        {onReport ? (
          <Pressable accessibilityRole="button" hitSlop={14} onPress={() => onReport(r)}>
            <Text style={{ ...FONT.bold, fontSize: 13, color: c.muted }}>{t("rep.open")}</Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

export function TourReviews({ tourId }) {
  const { t } = useSettings();
  const { user } = useAuth();
  const c = useColors();
  const [state, setState] = useState({ list: [], ready: true, loading: true });
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const [reporting, setReporting] = useState(null); // жалоба: { kind, id }

  useEffect(() => {
    let alive = true;
    fetchReviews(tourId).then((s) => alive && setState({ ...s, loading: false }));
    return () => {
      alive = false;
    };
  }, [tourId]);

  const uid = user?.id;
  const [can, setCan] = useState(false); // был ли на этом туре
  useEffect(() => {
    let alive = true;
    canReview(tourId, uid).then((v) => alive && setCan(v), () => {});
    return () => {
      alive = false;
    };
  }, [tourId, uid]);

  const mine = user ? state.list.find((r) => r.user_id === user.id) : null;
  const others = state.list.filter((r) => r !== mine);
  const avg = avgRating(state.list);
  const muted = { ...FONT.ui, fontSize: 13, color: c.muted };

  const send = async () => {
    setBusy(true);
    setErr(false);
    try {
      const saved = await saveReview({ tourId, rating: form.rating, body: form.body });
      setState((s) => ({ ...s, list: [saved, ...s.list.filter((r) => r.id !== saved.id)] }));
      setForm(null);
    } catch {
      setErr(true);
    }
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    setErr(false);
    try {
      await deleteReview(mine.id);
      setState((s) => ({ ...s, list: s.list.filter((r) => r.id !== mine.id) }));
    } catch {
      setErr(true);
    }
    setBusy(false);
  };

  if (state.loading) return <Text style={muted}>…</Text>;

  const box = { gap: 10, padding: 14, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card };
  return (
    <View style={{ gap: 10 }}>
      {avg != null && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ ...FONT.heavy, fontSize: 17, color: c.ink }}>{avg.toFixed(1)}</Text>
          <Stars value={Math.round(avg)} />
        </View>
      )}
      {form ? (
        <View style={box}>
          <RatePicker value={form.rating} onPick={(rating) => setForm((f) => ({ ...f, rating }))} />
          <TextInput
            value={form.body}
            onChangeText={(body) => setForm((f) => ({ ...f, body }))}
            multiline
            maxLength={1000}
            placeholder={t("rev.placeholder")}
            placeholderTextColor={c.muted}
            accessibilityLabel={t("rev.placeholder")}
            style={{ minHeight: 96, padding: 12, textAlignVertical: "top", borderRadius: RADIUS.btn, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, ...FONT.ui, fontSize: 15, color: c.ink }}
          />
          {err && <Text style={{ ...FONT.bold, fontSize: 13, color: c.danger }}>{t("rev.err")}</Text>}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}><Button secondary title={t("common.cancel")} onPress={() => (setForm(null), setErr(false))} disabled={busy} /></View>
            <View style={{ flex: 1 }}><Button title={t("rev.send")} onPress={send} disabled={busy || !form.rating || form.body.trim().length < 3} /></View>
          </View>
        </View>
      ) : mine ? (
        <View style={box}>
          <Text style={muted}>{t("rev.yours")}</Text>
          <ReviewItem r={mine} />
          {err && <Text style={{ ...FONT.bold, fontSize: 13, color: c.danger }}>{t("profile.deleteErr.other")}</Text>}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}><Button secondary title={t("rev.edit")} onPress={() => (setErr(false), setForm({ rating: mine.rating, body: mine.body }))} /></View>
            <View style={{ flex: 1 }}><Button secondary title={t("rev.delete")} onPress={remove} disabled={busy} /></View>
          </View>
        </View>
      ) : user && !can ? (
        state.list.length > 0 && <Text style={muted}>{t("rev.afterTrip")}</Text>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => (user ? setForm({ rating: 0, body: "" }) : router.push("/login?why=review"))} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ ...FONT.heavy, fontSize: 15, color: c.accentDark }}>{t(user ? "rev.write" : "rev.login")}</Text>
        </Pressable>
      )}
      {others.length === 0 && !mine && <Text style={muted}>{t(state.error ? "profile.deleteErr.other" : "detail.noReviews")}</Text>}
      {others.map((r) => <ReviewItem key={r.id} r={r} onReport={(x) => (user ? setReporting({ kind: "review", id: x.id }) : router.push("/login?why=report"))} />)}
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
    </View>
  );
}
