import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { MessageCircle, Phone } from "lucide-react-native";
import { subscribeEvents } from "../../../../../src/booking/booking-api";
import { useSettings } from "../../../../../src/settings-context";
import { fetchAgencyBooking, fetchGuides, updateBooking } from "../../../../../src/agency/agency-api";
import { errorKey, guideOptions } from "../../../../../src/agency/booking-helpers";
import { useBookingGuides } from "../../../../../src/agency/useBookingGuides";
import { Button } from "../../../../lib/ui";
import { FONT, useColors } from "../../../../lib/theme";
import { useRoles } from "../../../../lib/roles";
import { AgencyGate, NoAgency, useFocusTick } from "../../../../lib/agency/Gate";
import { AgScreen, Card, Chip, Chips, Field, Input, KV, Row, StatusBadge, Title, Txt } from "../../../../lib/agency/ui";
import { readTime, timeOsh, todayOsh } from "../../../../lib/agency/time";

// карточка заявки — как BookingDetail в src/agency/BookingsTab.jsx:
// подтвердить с гидом, временем встречи и комментарием, отклонить с причиной, «тур состоялся», чат.
// Переходы статуса проверяет база (booking_guard).

function contactHref(c) {
  const v = (c || "").trim();
  if (/^@\w+/.test(v)) return `https://t.me/${v.slice(1)}`;
  if (/@/.test(v)) return `mailto:${v}`;
  if (/^\+?[\d\s()-]{7,}$/.test(v)) return `tel:${v.replace(/[^\d+]/g, "")}`;
  return null;
}

export default function BookingScreen() {
  const { id } = useLocalSearchParams();
  const { t } = useSettings();
  const { admin } = useRoles(); // админ ведёт заявки на туры без кабинета
  return <AgencyGate title={t("ag.tab.bookings")}>{({ agency }) => (agency || admin ? <Loader id={String(id)} /> : <NoAgency />)}</AgencyGate>;
}

function Loader({ id }) {
  const { t } = useSettings();
  const [b, setB] = useState(undefined);
  const [live, setLive] = useState(0);
  // турист мог отменить или написать, пока карточка открыта — перечитываем по событиям, как список в вебе
  useEffect(() => subscribeEvents(`agency-bk-${id}`, (e) => (!e || e.booking_id === id) && setLive((x) => x + 1)), [id]);
  useEffect(() => {
    let off = false;
    fetchAgencyBooking(id)
      .then((d) => !off && setB(d || null))
      .catch(() => !off && setB((x) => x ?? null)); // уже открыта — не стираем то, что вводят
    return () => {
      off = true;
    };
  }, [id, live]);
  if (b === undefined) return <AgScreen title={t("ag.tab.bookings")}><Txt kind="muted">{t("ag.loading")}</Txt></AgScreen>;
  if (!b) return <AgScreen title={t("ag.tab.bookings")}><Txt kind="error">{t("ag.loadError")}</Txt></AgScreen>;
  return <Detail booking={b} onChanged={(row) => setB((x) => ({ ...x, ...row }))} onStale={() => setLive((x) => x + 1)} />;
}

function Detail({ booking: b, onChanged, onStale }) {
  const { t, money, paidText, plural, fmtDate } = useSettings();
  const c = useColors();
  const [guides, setGuides] = useState(null);
  const focus = useFocusTick(); // вернулись после добавления гида — перечитать
  const [f, setF] = useState(() => ({ guide_id: b.guide_id || "", time: timeOsh(b.meet_at) || b.start_time || "", note: b.agency_note || "" }));
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const href = contactHref(b.contact);
  const today = todayOsh();

  useEffect(() => {
    let off = false;
    fetchGuides(b.agency_id).then((d) => !off && setGuides(d.filter((g) => g.active || g.id === b.guide_id))).catch(() => !off && b.agency_id && setError("ag.loadError"));
    return () => {
      off = true;
    };
  }, [b.agency_id, b.guide_id, focus]);

  async function run(patch) {
    setBusy(true);
    setError(null);
    try {
      onChanged(await updateBooking(b, patch));
      setDeclining(false);
    } catch (err) {
      console.warn(err);
      const key = errorKey(err);
      setError(key);
      if (key === "ag.bk.changed") onStale();
    } finally {
      setBusy(false);
    }
  }

  const time = readTime(f.time);
  const slots = useBookingGuides(b, time);
  const details = () => ({
    guide_id: f.guide_id || null,
    meet_at: time ? `${b.date}T${time}:00+06:00` : null,
    agency_note: f.note.trim() || null,
  });
  // у туров без кабинета гидов нет; у подтверждённой без гида (удалён) — не требуем
  const needsGuide = !!b.agency_id && (b.status === "pending" || !!b.guide_id);
  const withDetails = (patch) => {
    if (needsGuide && !f.guide_id) return setError("ag.bk.guideRequired");
    if (!time) return setError("ag.bk.timeRequired");
    run({ ...patch, ...details() });
  };
  const decline = () => (reason.trim().length < 3 ? setError("ag.bk.reasonRequired") : run({ status: "declined", decline_reason: reason.trim() }));

  const editable = b.status === "pending" || b.status === "confirmed";
  const setField = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  return (
    <AgScreen title={b.tour?.title || b.tour_id} sub={<StatusBadge kind="bk" status={b.status} />}>
      <Card>
        {b.paid_at ? <Txt style={{ ...FONT.bold, color: c.success }}>{t("ag.bk.paidSum", { sum: paidText(b.paid_amount, b.paid_currency) })}</Txt> : null}
        <KV
          rows={[
            ["ag.bk.date", `${fmtDate(b.date)}${b.meet_at || b.start_time ? `, ${timeOsh(b.meet_at) || b.start_time}` : ""}`],
            ["ag.bk.guests", plural("pl.guests", b.guests)],
            ["ag.bk.sum", b.total_usd == null ? t("price.request") : money(Number(b.total_usd))],
            ["ag.bk.tourist", b.name],
            [
              "ag.bk.contactLabel",
              href ? (
                <Pressable onPress={() => Linking.openURL(href)}>
                  <Text style={{ ...FONT.bold, fontSize: 13, color: c.accent, textDecorationLine: "underline" }}>{b.contact}</Text>
                </Pressable>
              ) : b.contact,
            ],
            ["ag.bk.code", `${b.code}${b.lang ? ` · ${b.lang.toUpperCase()}` : ""}`],
            ["ag.bk.reason", b.decline_reason],
          ]}
        />
        {href ? <View style={{ flexDirection: "row" }}><Chip Icon={Phone} label={t("ag.bk.contact")} onPress={() => Linking.openURL(href)} /></View> : null}
      </Card>

      {editable && !declining && (
        <Card>
          <Title>{t(b.status === "pending" ? "ag.bk.confirmTitle" : "ag.bk.detailsTitle")}</Title>
          <Txt kind="small">{t("ag.bk.detailsHint")}</Txt>
          {b.agency_id ? (
            <Field label={t("ag.bk.guide")} hint={guides?.length === 0 ? t("ag.bk.noGuides") : null} required={needsGuide}>
              <Chips value={f.guide_id} onChange={setField("guide_id")} options={[{ value: "", label: t("ag.bk.noGuide") }, ...guideOptions(guides || [], slots, b, { t, plural })]} />
              {guides?.length === 0 ? <View style={{ flexDirection: "row" }}><Chip label={t("ag.g.add")} onPress={() => router.push("/agency/guide/new")} /></View> : null}
            </Field>
          ) : null}
          <Field label={t("ag.bk.meetTime")} hint={t("ag.bk.meetTimeHint")} required>
            <Input value={f.time} onChangeText={setField("time")} placeholder="09:30" keyboardType="numbers-and-punctuation" maxLength={5} bad={!!f.time && !time} />
          </Field>
          <Field label={t("ag.bk.note")} hint={t("ag.bk.noteHint")}>
            <Input multiline rows={3} maxLength={1000} value={f.note} onChangeText={setField("note")} />
          </Field>
          {error ? <Txt kind="error">{t(error)}</Txt> : null}
          {b.status === "pending" ? (
            <Row>
              <View style={{ flex: 1 }}><Button title={t("ag.bk.confirm")} disabled={busy} onPress={() => withDetails({ status: "confirmed" })} /></View>
              <View style={{ flex: 1 }}><Button secondary title={t("ag.bk.decline")} disabled={busy} onPress={() => (setDeclining(true), setError(null))} /></View>
            </Row>
          ) : (
            <>
              <Button title={t("ag.bk.saveDetails")} disabled={busy} onPress={() => withDetails({})} />
              {b.date <= today ? <Button secondary title={t("ag.bk.markDone")} disabled={busy} onPress={() => run({ status: "done" })} /> : null}
            </>
          )}
        </Card>
      )}

      {declining && (
        <Card>
          <Title>{t("ag.bk.declineTitle")}</Title>
          <Field label={t("ag.bk.reason")} hint={t("ag.bk.reasonHint")} required>
            <Input multiline rows={3} maxLength={300} value={reason} onChangeText={setReason} />
          </Field>
          {error ? <Txt kind="error">{t(error)}</Txt> : null}
          <Row>
            <View style={{ flex: 1 }}><Button title={t("ag.bk.decline")} disabled={busy} onPress={decline} /></View>
            <View style={{ flex: 1 }}><Button secondary title={t("common.cancel")} disabled={busy} onPress={() => setDeclining(false)} /></View>
          </Row>
        </Card>
      )}

      {!editable && error ? <Txt kind="error">{t(error)}</Txt> : null}

      <Card>
        <Title>{t("chat.title")}</Title>
        <Button icon={<MessageCircle color={c.onDark} size={18} />} title={t("chat.title")} onPress={() => router.push({ pathname: "/chat/[id]", params: { id: b.id, code: b.code, side: "agency", name: b.name, title: b.tour?.title || b.tour_id, date: b.date, status: b.status } })} />
      </Card>
    </AgScreen>
  );
}
