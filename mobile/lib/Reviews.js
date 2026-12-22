import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { RATE_YURT } from "../../src/ornaments";
import { useSettings } from "../../src/settings-context";
import { useAuth } from "../../src/auth-context";
import { avgRating, canReview, deleteReview, fetchReviews, saveReview } from "../../src/reviews-api";
import { FONT, RADIUS, useColors } from "./theme";
import { Button } from "./ui";

// отзывы о туре — как TourReviews в src/Reviews.jsx (данные — общий src/reviews-api.js)
// одна «звезда» — маленькая юрта (Yurt в src/Reviews.jsx)
export function Yurt({ on, size }) {
  const c = useColors();
  const main = on ? c.gold : c.muted2;
  const accent = on ? c.accent : main;
  return (
    <Svg width={size} height={size} viewBox={RATE_YURT.viewBox}>
      <Path d={RATE_YURT.body} fill={on ? main : "none"} stroke={main} strokeWidth={5} strokeLinejoin="round" />
      <Path d={RATE_YURT.band} fill="none" stroke={accent} strokeWidth={4} strokeLinecap="round" />
      <Path d={RATE_YURT.door} fill={on ? accent : "none"} stroke={accent} strokeWidth={4} strokeLinejoin="round" />
    </Svg>
  );
}

export function Stars({ value, onPick, size = 16 }) {
  return (
    <View style={{ flexDirection: "row", gap: onPick ? 4 : 2 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Yurt on={n <= value} size={size} />;
        return onPick ? (
          <Pressable key={n} onPress={() => onPick(n)} hitSlop={6} accessibilityRole="radio" accessibilityState={{ checked: n === value }} accessibilityLabel={`${n}/5`} style={{ padding: 4 }}>
            {icon}
          </Pressable>
        ) : (
          <View key={n}>{icon}</View>
        );
      })}
    </View>
  );
}

export function ReviewItem({ r, title, onPress }) {
  const { t, fmtDate } = useSettings();
  const c = useColors();
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ padding: 14, gap: 6, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text numberOfLines={1} style={{ flex: 1, ...FONT.heavy, fontSize: 15, color: c.ink }}>{title || r.author_name || t("rev.anon")}</Text>
        <Stars value={r.rating} size={15} />
      </View>
      <Text style={{ ...FONT.ui, fontSize: 14, lineHeight: 20, color: c.inkSoft }}>{r.body}</Text>
      <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{fmtDate(String(r.created_at).slice(0, 10))}</Text>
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

  const box = { gap: 10, padding: 14, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.bg2 };
  return (
    <View style={{ gap: 10 }}>
      {avg != null && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ ...FONT.heavy, fontSize: 18, color: c.ink }}>{avg.toFixed(1)}</Text>
          <Stars value={Math.round(avg)} />
        </View>
      )}
      {form ? (
        <View style={box}>
          <Stars value={form.rating} onPick={(rating) => setForm((f) => ({ ...f, rating }))} size={32} />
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
        <Text style={muted}>{t("rev.afterTrip")}</Text>
      ) : (
        <Button secondary title={t(user ? "rev.write" : "rev.login")} onPress={() => (user ? setForm({ rating: 0, body: "" }) : router.push("/login"))} />
      )}
      {others.length === 0 && !mine && <Text style={muted}>{t(state.error ? "profile.deleteErr.other" : "detail.noReviews")}</Text>}
      {others.map((r) => <ReviewItem key={r.id} r={r} />)}
    </View>
  );
}
