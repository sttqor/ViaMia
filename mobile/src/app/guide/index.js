import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { CalendarDays, ChevronRight } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { subscribeEvents } from "../../../../src/booking/booking-api";
import { fetchGuideBookings } from "../../../../src/agency/agency-api";
import { timeOsh, todayOsh } from "../../../../src/agency/booking-helpers";
import { useRoles } from "../../../lib/roles";
import { BellButton, Segmented } from "../../../lib/ui";
import { FONT, useColors } from "../../../lib/theme";
import { LogoutButton, useFocusTick } from "../../../lib/agency/Gate";
import { ProfileTab } from "../../../lib/agency/ProfileTab";
import { AgScreen, Card, Title, Txt } from "../../../lib/agency/ui";

// кабинет гида — как src/agency/GuideApp.jsx: агентство вписало почту или телефон гида,
// он вошёл и видит только свои туры (брони, где его назначили) и чат с туристом. Права — 06-guide-accounts.sql.
export default function GuideScreen() {
  const { t } = useSettings();
  const { guide } = useRoles();
  const [tab, setTab] = useState("trips");
  const right = (
    <View style={{ flexDirection: "row", gap: 6 }}>
      <BellButton />
      <LogoutButton />
    </View>
  );
  return (
    <AgScreen root title={guide?.name || t("gd.title")} sub={guide?.agencyName} right={right}>
      <Segmented
        label={t("gd.title")}
        value={tab}
        onChange={setTab}
        options={[
          { value: "trips", label: t("gd.trips") },
          { value: "profile", label: t("ag.tab.profile") },
        ]}
      />
      {tab === "trips" ? <Trips ids={guide?.ids || []} /> : <ProfileTab name={guide?.agencyName} guide />}
    </AgScreen>
  );
}

function Trips({ ids }) {
  const { t, plural, fmtDate } = useSettings();
  const c = useColors();
  const [list, setList] = useState(null);
  const [error, setError] = useState(false);
  const [live, setLive] = useState(0);
  const tick = useFocusTick();
  const key = ids.join(",");
  // назначили на тур или сменили время (событие «assigned») — перечитываем
  useEffect(() => subscribeEvents(`guide-m-${key}`, () => setLive((x) => x + 1)), [key]);
  useEffect(() => {
    let off = false;
    fetchGuideBookings(key ? key.split(",") : [])
      .then((d) => !off && (setList(d), setError(false)))
      .catch(() => !off && setError(true));
    return () => {
      off = true;
    };
  }, [key, live, tick]);

  if (error) return <Txt kind="error">{t("ag.loadError")}</Txt>;
  if (list === null) return <Txt kind="muted">{t("ag.loading")}</Txt>;
  if (list.length === 0) return <Card><Txt kind="muted">{t("gd.empty")}</Txt></Card>;

  const today = todayOsh();
  const upcoming = list.filter((b) => b.status === "confirmed" && b.date >= today);
  const past = list.filter((b) => !(b.status === "confirmed" && b.date >= today)).reverse();
  const row = (b) => (
    <Pressable key={b.id} onPress={() => router.push(`/guide/${b.id}`)} accessibilityRole="button">
      <Card style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ ...FONT.bold, fontSize: 16, color: c.ink }}>{b.tour?.title || b.tour_id}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <CalendarDays size={14} color={c.muted} />
            <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>
              {b.date === today ? t("booking.today") : fmtDate(b.date)}
              {b.meet_at ? ` · ${timeOsh(b.meet_at)}` : ""} · {plural("pl.guests", b.guests)}
            </Text>
          </View>
          <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{b.name}</Text>
        </View>
        <ChevronRight size={18} color={c.muted} />
      </Card>
    </Pressable>
  );
  return (
    <>
      {upcoming.length > 0 && <Title>{t("gd.upcoming")}</Title>}
      {upcoming.map(row)}
      {past.length > 0 && <Title>{t("gd.past")}</Title>}
      {past.map(row)}
    </>
  );
}
