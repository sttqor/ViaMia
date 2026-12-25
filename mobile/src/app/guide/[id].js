import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { MessageCircle, Phone } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { subscribeEvents } from "../../../../src/booking/booking-api";
import { fetchGuideBookings } from "../../../../src/agency/agency-api";
import { contactHref, timeOsh } from "../../../../src/agency/booking-helpers";
import { useRoles } from "../../../lib/roles";
import { Button } from "../../../lib/ui";
import { FONT, useColors } from "../../../lib/theme";
import { AgScreen, Card, Chip, KV, StatusBadge, Title, Txt } from "../../../lib/agency/ui";

// бронь в кабинете гида — как деталь в src/agency/GuideApp.jsx: кто, когда, где встреча, чат с туристом
export default function GuideTripScreen() {
  const { id } = useLocalSearchParams();
  const { t, plural, fmtDate } = useSettings();
  const { guide } = useRoles();
  const c = useColors();
  const [b, setB] = useState(undefined);
  const [live, setLive] = useState(0);
  const key = (guide?.ids || []).join(",");
  useEffect(() => subscribeEvents(`guide-trip-${id}`, (e) => (!e || e.booking_id === id) && setLive((x) => x + 1)), [id]);
  useEffect(() => {
    let off = false;
    // shortcut: берём из списка своих броней (их до 200), отдельного запроса на одну бронь нет
    fetchGuideBookings(key ? key.split(",") : [])
      .then((d) => !off && setB(d.find((x) => x.id === String(id)) || null))
      .catch(() => !off && setB((x) => x ?? null));
    return () => {
      off = true;
    };
  }, [id, key, live]);

  if (b === undefined) return <AgScreen title={t("gd.trips")}><Txt kind="muted">{t("ag.loading")}</Txt></AgScreen>;
  if (!b) return <AgScreen title={t("gd.trips")}><Txt kind="error">{t("ag.loadError")}</Txt></AgScreen>;
  const href = contactHref(b.contact);
  return (
    <AgScreen title={b.tour?.title || b.tour_id} sub={<StatusBadge kind="bk" status={b.status} />}>
      <Card>
        <KV
          rows={[
            ["ag.bk.date", `${fmtDate(b.date)}${b.meet_at ? `, ${timeOsh(b.meet_at)}` : ""}`],
            ["ag.bk.guests", plural("pl.guests", b.guests)],
            ["gd.meeting", b.tour?.meeting],
            ["ag.bk.tourist", b.name],
            [
              "ag.bk.contactLabel",
              href ? (
                <Pressable onPress={() => Linking.openURL(href)}>
                  <Text style={{ ...FONT.bold, fontSize: 13, color: c.accent }}>{b.contact}</Text>
                </Pressable>
              ) : (
                b.contact
              ),
            ],
            ["gd.note", b.agency_note],
            ["ag.bk.code", b.code],
          ]}
        />
        {href ? <View style={{ flexDirection: "row" }}><Chip Icon={Phone} label={t("ag.bk.contact")} onPress={() => Linking.openURL(href)} /></View> : null}
      </Card>
      <Card>
        <Title>{t("chat.title")}</Title>
        <Button icon={<MessageCircle color={c.onDark} size={18} />} title={t("chat.title")} onPress={() => router.push({ pathname: "/chat/[id]", params: { id: b.id, code: b.code, side: "agency", name: b.name, title: b.tour?.title || b.tour_id, date: b.date, status: b.status } })} />
      </Card>
    </AgScreen>
  );
}
