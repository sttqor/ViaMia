import { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { CalendarDays, ChevronRight } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { useAuth } from "../../../../src/auth-context";
import { deleteMyAccount } from "../../../../src/api";
import { subscribeEvents } from "../../../../src/booking/booking-api";
import { fetchGuideBookings } from "../../../../src/agency/agency-api";
import { timeOsh, todayOsh } from "../../../../src/agency/booking-helpers";
import { useRoles } from "../../../lib/roles";
import { BellButton } from "../../../lib/ui";
import { FONT, useColors } from "../../../lib/theme";
import { LogoutButton, useFocusTick } from "../../../lib/agency/Gate";
import { AgScreen, Card, Chips, Title, Txt } from "../../../lib/agency/ui";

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
      <Chips
        value={tab}
        onChange={setTab}
        options={[
          { value: "trips", label: t("gd.trips") },
          { value: "profile", label: t("ag.tab.profile") },
        ]}
      />
      {tab === "trips" ? <Trips ids={guide?.ids || []} /> : <Profile />}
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

// профиль гида: те же экраны, что у туриста (имя и фото, способы входа, язык, политика)
function Profile() {
  const { t } = useSettings();
  const { signOut } = useAuth();
  const c = useColors();
  const item = (label, onPress, danger) => (
    <Pressable key={label} onPress={onPress} accessibilityRole="button" style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Text style={{ ...FONT.ui, fontSize: 15, color: danger ? c.accent : c.ink }}>{label}</Text>
      <ChevronRight size={16} color={c.muted} />
    </Pressable>
  );
  const remove = () =>
    Alert.alert(t("profile.delete"), t("profile.deleteWarn"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("profile.delete"),
        style: "destructive",
        onPress: () =>
          deleteMyAccount().then(
            async () => {
              await signOut();
              router.replace("/");
            },
            (e) => Alert.alert(t(/paid_booking/.test(e?.message) ? "profile.deleteErr.paid" : "ag.saveError"))
          ),
      },
    ]);
  return (
    <>
      <Card>
        {item(t("profile.edit"), () => router.push("/profile-edit"))}
        {item(t("link.emailTitle"), () => router.push("/account?mode=email"))}
        {item(t("link.passwordTitle"), () => router.push("/account?mode=password"))}
      </Card>
      <Card>
        {item(t("profile.language"), () => router.push("/pick?kind=lang"))}
        {item(t("profile.privacy"), () => router.push("/privacy?kind=privacy"))}
        {item(t("profile.terms"), () => router.push("/privacy?kind=terms"))}
      </Card>
      <Card>{item(t("profile.delete"), remove, true)}</Card>
    </>
  );
}
