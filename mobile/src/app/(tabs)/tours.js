import { useMemo, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { router, useScrollToTop } from "expo-router";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { BadgeCheck, Compass, Search } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { useContent } from "../../../../src/content-context";
import { CATEGORIES } from "../../../../src/data";
import { agenciesOf } from "../../../../src/agencies";
import { ChipRow, TourCard } from "../../../lib/ui";
import { FONT, H, RADIUS, cardBox, useColors } from "../../../lib/theme";
import { EASE_OUT } from "../../../lib/motion";
import { ModeScreen } from "../../../lib/ModeScreen";
import { listLayout, tourExit } from "../../../lib/lists/listMotion";
import { ErrorView, Loader, TundukBg } from "../../../lib/Status";
import { EnterView } from "../../../lib/Enter";

// появление карточки: лёгкий подъём, задержка по кругу из 6 (inView в src/components/shared.js)
const rise = (i) => FadeInDown.duration(300).delay((i % 6) * 30).easing(EASE_OUT);

// агентства под списком «с гидом» — как AgencyBlock в src/views/ToursView.jsx
function AgencyBlock({ tours, q, found, onPick }) {
  const { t, plural } = useSettings();
  const c = useColors();
  const all = useMemo(() => agenciesOf(tours), [tours]);
  // при поиске — только агентства по запросу или с найденными турами
  const agencies = q ? all.filter((a) => a.name.toLowerCase().includes(q) || found.some((x) => x.agencyName === a.name)) : all;
  if (agencies.length === 0) return null;
  const link = { ...FONT.heavy, fontSize: 13, color: c.accentDark };
  return (
    <View style={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 24 }}>
      <Text style={{ ...FONT.display, fontSize: 17, color: c.ink, marginBottom: 12 }}>{t("home.agencies")}</Text>
      <View style={{ gap: 10 }}>
        {agencies.map((a, i) => (
          <EnterView key={a.name} entering={rise(i)} style={{ flexDirection: "row", gap: 12, padding: 14, ...cardBox(c) }}>
            {a.logo ? (
              <Image source={a.logo} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
            ) : (
              <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.solid, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ ...FONT.display, fontSize: 22, color: c.onSolid }}>{a.name.slice(0, 1)}</Text>
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{a.name}</Text>
                {a.verified && <BadgeCheck color={c.success} size={15} accessibilityLabel={t("label.verified")} />}
              </View>
              <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t("home.agencyTours", { n: plural("pl.tours", a.count) })}</Text>
              <View style={{ flexDirection: "row", gap: 14, marginTop: 8, flexWrap: "wrap" }}>
                <Pressable onPress={() => onPick(a.name)} hitSlop={8}>
                  <Text style={link}>{t("home.agencyOpen")}</Text>
                </Pressable>
              </View>
            </View>
          </EnterView>
        ))}
      </View>
    </View>
  );
}

// список одного режима — та же логика и порядок, что в src/views/ToursView.jsx: чипы, карточки, агентства
const CHIPS_H = 64; // полоса чипов: у неё свой жест вбок
function ToursList({ mode, query, setQuery, category, setCategory, toTop }) {
  const { t, loc } = useSettings();
  const { cityTours, otherTours, toursStatus, reload } = useContent();
  const c = useColors();
  const ofMode = (x) => Boolean(x.selfGuided) === (mode === "self");
  const pool = cityTours.filter(ofMode);
  const cats = CATEGORIES.filter((x) => x.id === "all" || pool.some((e) => e.category === x.id));
  const active = cats.some((x) => x.id === category) ? category : "all";
  const q = query.trim().toLowerCase();
  const matches = (raw) => {
    if (!q) return true;
    const e = loc(raw);
    return `${e.title} ${e.place} ${e.type} ${raw.title} ${raw.place} ${raw.type} ${raw.agencyName || ""}`
      .toLowerCase()
      .includes(q);
  };
  const list = pool.filter((raw) => (active === "all" || raw.category === active) && matches(raw));
  const elsewhere = q ? otherTours.filter((raw) => ofMode(raw) && matches(raw)) : []; // ищут то, чего в этом городе нет
  const open = (item) => router.push(`/tour/${encodeURIComponent(item.id)}`);

  const card = (item, i) => (
    <EnterView key={item.id} entering={rise(i)} exiting={tourExit} layout={listLayout}>
      <TourCard item={item} onPress={() => open(item)} />
    </EnterView>
  );

  // агентств ещё нет — «Скоро» (src/views/ToursView.jsx)
  if (pool.length === 0 && elsewhere.length === 0) {
    if (toursStatus === "loading") return <Loader />;
    if (toursStatus === "error") return <ErrorView onRetry={reload} />;
    return (
      <View style={{ alignItems: "center", gap: 6, marginTop: 16, marginHorizontal: 16, padding: 24, ...cardBox(c) }}>
        <Compass color={c.accent} size={32} />
        <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{t("profile.soon")}</Text>
        <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted, textAlign: "center" }}>{t("tours.soonText")}</Text>
      </View>
    );
  }

  return (
    <>
        <View style={{ marginTop: 12 }}>
          <ChipRow items={cats} value={active} onChange={setCategory} />
        </View>

        <Animated.View layout={listLayout} style={{ paddingHorizontal: 16, paddingBottom: 20, marginTop: 4, gap: 14 }}>
          {list.length === 0 && elsewhere.length === 0 && (
            <EnterView entering={ZoomIn.duration(200).easing(EASE_OUT)} style={{ alignItems: "center", gap: 6, padding: 24, ...cardBox(c) }}>
              <Search color={c.ink} size={32} />
              <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{t("tours.emptyTitle")}</Text>
              <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted, textAlign: "center" }}>{t("tours.emptyText")}</Text>
            </EnterView>
          )}
          {list.map(card)}
          {elsewhere.length > 0 && <Text style={{ ...FONT.display, fontSize: 17, color: c.ink, marginTop: 8 }}>{t("city.elsewhere")}</Text>}
          {elsewhere.map(card)}
        </Animated.View>

        {mode === "guided" && (
          <AgencyBlock
            tours={pool}
            q={q}
            found={list}
            onPick={(name) => {
              setCategory("all");
              setQuery(name);
              toTop();
            }}
          />
        )}
    </>
  );
}

// поиск, «сам / с гидом» и два списка рядом: листаются пальцем (lib/ModeScreen.js)
export default function ToursScreen() {
  const { t } = useSettings();
  const c = useColors();
  const scroll = useRef(null);
  useScrollToTop(scroll);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const list = { query, setQuery, category, setCategory, toTop: () => scroll.current?.scrollTo({ y: 0, animated: true }) };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: c.bgWarm }}>
      <TundukBg />
      <ModeScreen
        ref={scroll}
        noSwipe={CHIPS_H}
        below={() => (
        <View style={{ paddingTop: 4, paddingHorizontal: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: H.btn, paddingHorizontal: 14, borderRadius: RADIUS.btn, borderWidth: 1, borderColor: c.line, backgroundColor: c.bg }}>
            <Search color={c.muted2} size={18} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t("tours.search")}
              placeholderTextColor={c.muted}
              returnKeyType="search"
              style={{ flex: 1, ...FONT.ui, fontSize: 15, color: c.ink, padding: 0 }}
            />
          </View>
        </View>
        )}
        self={<ToursList mode="self" {...list} />}
        guided={<ToursList mode="guided" {...list} />}
      />
    </SafeAreaView>
  );
}
