import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useContent } from "../../../src/content-context";
import { agencyToursOf } from "../../../src/agencies";
import { avgRating, fetchReviewsForTours } from "../../../src/reviews-api";
import { priceText } from "../../../src/components/shared";
import { Screen } from "../../lib/Screen";
import { ReviewItem, Stars } from "../../lib/Reviews";
import { ModeLabel } from "../../lib/ui";
import { FONT, RADIUS, useColors } from "../../lib/theme";

// профиль агентства из тура (AgencyProfile в src/AgencyProfile.jsx): о нём, все туры, отзывы обо всех турах
export default function OrgScreen() {
  const { tour: tourId } = useLocalSearchParams();
  const { tours: all, byId } = useContent();
  const { t, loc, money, plural } = useSettings();
  const c = useColors();
  const tour = byId(String(tourId));
  const tours = tour ? agencyToursOf(all, { id: tour.agencyId, name: tour.agencyName }) : [];
  const ids = tours.map((x) => x.id).join(",");
  const [rev, setRev] = useState({ list: [], loading: true });

  useEffect(() => {
    let alive = true;
    fetchReviewsForTours(ids ? ids.split(",") : []).then((s) => alive && setRev({ ...s, loading: false }));
    return () => {
      alive = false;
    };
  }, [ids]);

  if (!tour) return <Screen title={t("common.nothing")} />;
  const { agencyName: name, agencyLogo: logo, agencyVerified: verified } = tour;
  const avg = avgRating(rev.list);
  const tourOf = new Map(tours.map((x) => [x.id, x]));
  const open = (x) => router.push(`/tour/${encodeURIComponent(x.id)}`);
  const muted = { ...FONT.ui, fontSize: 13, color: c.muted };
  const h2 = { ...FONT.heavy, fontSize: 17, color: c.ink, marginTop: 4 };

  return (
    <Screen title={t("detail.organizer")}>
      <View style={{ alignItems: "center", gap: 8 }}>
        {logo ? (
          <Image source={logo} style={{ width: 80, height: 80, borderRadius: RADIUS.card, backgroundColor: c.bg2 }} contentFit="cover" />
        ) : (
          <View style={{ width: 80, height: 80, borderRadius: RADIUS.card, backgroundColor: c.solid, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ ...FONT.display, fontSize: 34, color: c.onSolid }}>{name.slice(0, 1)}</Text>
          </View>
        )}
        <Text style={{ ...FONT.display, fontSize: 26, color: c.ink, textAlign: "center" }}>{name}</Text>
        {verified ? <ModeLabel self verified>{t("label.verified")}</ModeLabel> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 8 }}>
          <Text style={muted}>{plural("pl.tours", tours.length)}</Text>
          {tour.agencyFounded ? <Text style={muted}>{t("org.founded", { n: tour.agencyFounded })}</Text> : null}
          {tour.agencyTourists ? <Text style={muted}>{t("org.tourists", { n: tour.agencyTourists })}</Text> : null}
          {avg != null ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Text style={{ ...FONT.heavy, fontSize: 13, color: c.ink }}>{avg.toFixed(1)}</Text>
              <Stars value={Math.round(avg)} size={14} />
              <Text style={muted}>{`· ${plural("pl.reviews", rev.list.length)}`}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <Text style={h2}>{t("org.tours")}</Text>
      {tours.map((x) => {
        const e = loc(x);
        return (
          <Pressable key={x.id} onPress={() => open(x)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 8, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 })}>
            <Image source={e.image} style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={1} style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{e.title}</Text>
              <Text style={muted}>{priceText(e, t, money)}</Text>
            </View>
            <ChevronRight color={c.muted} size={18} />
          </Pressable>
        );
      })}

      <Text style={h2}>{t("org.reviews")}</Text>
      {rev.loading ? (
        <Text style={muted}>…</Text>
      ) : rev.list.length === 0 ? (
        <Text style={muted}>{t("detail.noReviews")}</Text>
      ) : (
        rev.list.map((r) => {
          const x = tourOf.get(r.tour_id);
          return <ReviewItem key={r.id} r={r} title={x ? `${r.author_name || t("rev.anon")} · ${loc(x).title}` : undefined} onPress={x ? () => open(x) : undefined} />;
        })
      )}
    </Screen>
  );
}
