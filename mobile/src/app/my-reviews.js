import { useEffect, useState } from "react";
import { Text } from "react-native";
import { router } from "expo-router";
import { useSettings } from "../../../src/settings-context";
import { useAuth } from "../../../src/auth-context";
import { useContent } from "../../../src/content-context";
import { fetchMyReviews } from "../../../src/reviews-api";
import { Screen } from "../../lib/Screen";
import { ReviewItem } from "../../lib/Reviews";
import { FONT, useColors } from "../../lib/theme";

// «Мои отзывы» из профиля (MyReviewsScreen в src/Reviews.jsx): тап — экран тура
export default function MyReviews() {
  const { t, loc } = useSettings();
  const { user } = useAuth();
  const { byId } = useContent();
  const c = useColors();
  const [state, setState] = useState({ list: [], ready: true, loading: true });
  useEffect(() => {
    let alive = true;
    fetchMyReviews(user?.id).then((s) => alive && setState({ ...s, loading: false }));
    return () => {
      alive = false;
    };
  }, [user?.id]);
  const muted = { ...FONT.ui, fontSize: 14, color: c.muted };
  return (
    <Screen title={t("rev.mine")}>
      {state.loading ? (
        <Text style={muted}>…</Text>
      ) : !state.ready || state.list.length === 0 ? (
        <Text style={muted}>{t(state.error ? "profile.deleteErr.other" : "rev.mineEmpty")}</Text>
      ) : (
        state.list.map((r) => {
          const tour = byId(r.tour_id);
          return <ReviewItem key={r.id} r={r} title={tour ? loc(tour).title : r.tour_id} onPress={tour ? () => router.push(`/tour/${encodeURIComponent(tour.id)}`) : undefined} />;
        })
      )}
    </Screen>
  );
}
