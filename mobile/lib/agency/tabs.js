import { Fragment, useEffect, useMemo, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { BadgeCheck, MessageCircle, Pencil, Plus, Trash2 } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { subscribeEvents } from "../../../src/booking/booking-api";
import { deleteGuide, deleteTour, STATS_DAYS, fetchAgencyBookings, fetchGuides, fetchMyTours, fetchTourStats, fetchUnreadByBooking, setMyTourStatus } from "../../../src/agency/agency-api";
import { byDay, emptyKey, filterBookings, tripSeats, waitOf } from "../../../src/agency/booking-filter";
import { errorKey } from "../../../src/agency/booking-helpers";
import { Button, Segmented } from "../ui";
import { FONT, RADIUS, useColors } from "../theme";
import { Banner, Card, EmptyCard, Chip, KV, Row, StatusBadge, Title, Txt } from "./ui";
import { timeOsh, todayOsh } from "./time";

// вкладки кабинета — как ToursTab / AgencyInfo / AgencyStatus (AgencyApp.jsx), BookingsTab.jsx, GuidesTab.jsx

const ask = (title, okLabel, onOk, cancelLabel) =>
  Alert.alert(title, undefined, [
    { text: cancelLabel, style: "cancel" },
    { text: okLabel, style: "destructive", onPress: onOk },
  ]);

export function Intro() {
  const { t } = useSettings();
  return (
    <Card>
      <Title>{t("ag.intro.title")}</Title>
      <Txt kind="muted">{t("ag.intro.text")}</Txt>
      {[1, 2, 3, 4].map((n) => (
        <View key={n} style={{ gap: 2 }}>
          <Txt kind="bold">{`${n}. ${t(`ag.intro.s${n}`)}`}</Txt>
          <Txt kind="muted">{t(`ag.intro.s${n}t`)}</Txt>
        </View>
      ))}
    </Card>
  );
}

export function AgencyStatus({ agency, onEdit }) {
  const { t } = useSettings();
  const c = useColors();
  if (agency.status === "approved") {
    return (
      <Banner tone="ok">
        <Row style={{ justifyContent: "flex-start" }}><BadgeCheck color={c.success} size={18} /><Txt kind="bold" style={{ color: c.success }}>{t("ag.st.approvedTitle")}</Txt></Row>
        <Txt kind="note" style={{ color: c.success }}>{t("ag.st.approvedText")}</Txt>
      </Banner>
    );
  }
  if (agency.status === "rejected") {
    return (
      <Banner tone="bad" title={t("ag.st.rejectedTitle")}>
        {agency.reject_reason ? <Txt kind="note">{`${t("ag.reason")}: ${agency.reject_reason}`}</Txt> : null}
        <Txt kind="note">{t("ag.st.rejectedText")}</Txt>
        <View style={{ flexDirection: "row" }}><Chip label={t("ag.form.fix")} onPress={onEdit} /></View>
      </Banner>
    );
  }
  if (agency.status === "blocked") {
    return (
      <Banner tone="bad" title={t("ag.st.blockedTitle")}>
        {agency.reject_reason ? <Txt kind="note">{`${t("ag.reason")}: ${agency.reject_reason}`}</Txt> : null}
        <Txt kind="note">{t("ag.st.blockedText")}</Txt>
      </Banner>
    );
  }
  return <Banner title={t("ag.st.pendingTitle")}><Txt kind="note">{t("ag.st.pendingText")}</Txt></Banner>;
}

export function AgencyInfo({ agency, onEdit }) {
  const { t } = useSettings();
  return (
    <Card>
      <Row>
        <Title>{agency.name}</Title>
        <StatusBadge kind="agency" status={agency.status} />
      </Row>
      <KV
        rows={[
          ["ag.f.legal", agency.legal_name],
          ["ag.f.inn", agency.inn],
          ["ag.f.license", agency.license_no],
          ["ag.f.address", agency.address],
          ["ag.f.phone", agency.phone],
          ["ag.f.telegram", agency.telegram],
          ["ag.f.email", agency.email],
          ["ag.f.website", agency.website],
          ["ag.f.founded", agency.founded_year],
          ["ag.f.tourists", agency.tourists_per_year],
        ]}
      />
      {agency.about ? <Txt>{agency.about}</Txt> : null}
      {agency.status !== "blocked" ? <Button secondary title={t("ag.form.editTitle")} onPress={onEdit} /> : null}
    </Card>
  );
}

function Thumb({ uri, round, letter }) {
  const c = useColors();
  const s = { width: 72, height: 72, borderRadius: round ? 36 : 14, backgroundColor: c.bg2 };
  if (uri) return <Image source={uri} style={s} contentFit="cover" />;
  return <View style={[s, { alignItems: "center", justifyContent: "center" }]}><Text style={{ ...FONT.heavy, fontSize: 17, color: c.accentDark }}>{letter}</Text></View>;
}

// ── туры ─────────────────────────────────────────────
export function ToursTab({ agency, tick }) {
  const { t, money } = useSettings();
  const c = useColors();
  const [tours, setTours] = useState(null);
  const [stats, setStats] = useState({});
  const [error, setError] = useState(null);

  useEffect(() => {
    let off = false;
    fetchMyTours(agency.id)
      .then((d) => !off && (setTours(d), setError(null)))
      .catch((err) => {
        console.warn("Кабинет: туры", err);
        if (!off) setError("ag.loadError");
      });
    fetchTourStats(agency.id).then((d) => !off && setStats(d), () => {}); // без цифр список туров всё равно работает
    return () => {
      off = true;
    };
  }, [agency.id, tick]);

  async function changeStatus(row, status) {
    try {
      const fresh = await setMyTourStatus(row.id, status);
      setTours((list) => list.map((x) => (x.id === row.id ? fresh : x)));
      setError(null);
    } catch (err) {
      console.warn(err);
      setError(errorKey(err));
    }
  }

  const remove = (row) =>
    ask(t("ag.tour.confirmDelete"), t("ag.delete"), async () => {
      try {
        await deleteTour(row);
        setTours((list) => list.filter((x) => x.id !== row.id));
      } catch (err) {
        console.warn(err);
        Alert.alert(t(err.code === "23503" ? "ag.tour.deleteHasBookings" : "ag.saveError"));
      }
    }, t("common.cancel"));

  if (agency.status === "blocked") return null;
  const edit = (id) => router.push(`/agency/tour/${id}`);

  return (
    <>
      <Button icon={<Plus color={c.onDark} size={18} />} title={t("ag.tour.new")} onPress={() => edit("new")} />
      {error ? <Txt kind="error">{t(error)}</Txt> : null}
      {tours === null && !error ? <Txt kind="muted">{t("ag.loading")}</Txt> : null}
      {tours?.length === 0 ? <EmptyCard>{t("ag.tour.empty")}</EmptyCard> : null}
      {tours?.map((row) => (
        <Card key={row.id}>
          <Pressable onPress={() => edit(row.id)} style={{ flexDirection: "row", gap: 12 }}>
            <Thumb uri={row.images?.[0]} />
            <View style={{ flex: 1, gap: 4 }}>
              <Txt kind="bold">{row.title}</Txt>
              <Txt kind="small">{`${row.place} · ${row.price == null ? t("price.request") : money(row.price)}`}</Txt>
              <StatusBadge kind="tour" status={row.status} />
              {row.status === "published" && stats[row.id] ? <Txt kind="small">{t("ag.tour.stats", { days: STATS_DAYS, ...stats[row.id] })}</Txt> : null}
              {row.paused_at ? <Txt kind="reason">{t("ag.paused.tour")}</Txt> : null}
              {(row.status === "rejected" || row.status === "draft") && row.reject_reason ? <Txt kind="reason">{`${t("ag.reason")}: ${row.reject_reason}`}</Txt> : null}
            </View>
          </Pressable>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            {(row.status === "draft" || row.status === "rejected" || (row.status === "hidden" && !(row.price > 0))) && <Chip label={t("ag.tour.editSend")} onPress={() => edit(row.id)} />}
            {row.status === "published" && <Chip label={t("ag.tour.hide")} onPress={() => changeStatus(row, "hidden")} />}
            {row.status === "hidden" && row.price > 0 && <Chip label={t("ag.tour.unhide")} onPress={() => changeStatus(row, "review")} />}
            {row.status === "review" && <Txt kind="small">{t("ag.tour.inReview")}</Txt>}
            <Chip Icon={Trash2} hint={t("ag.remove")} onPress={() => remove(row)} />
          </View>
        </Card>
      ))}
    </>
  );
}

// ── гиды ─────────────────────────────────────────────
export function GuidesTab({ agency, tick }) {
  const { t } = useSettings();
  const c = useColors();
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let off = false;
    fetchGuides(agency.id)
      .then((d) => !off && (setList(d), setError(null)))
      .catch(() => !off && setError("ag.loadError"));
    return () => {
      off = true;
    };
  }, [agency.id, tick]);

  const remove = (g) =>
    ask(t("ag.g.deleteAsk", { name: g.name }), t("ag.delete"), async () => {
      try {
        await deleteGuide(g);
        setList((l) => l.filter((x) => x.id !== g.id));
        setError(null);
      } catch (err) {
        console.warn(err);
        setError(errorKey(err));
      }
    }, t("common.cancel"));

  return (
    <>
      <Banner><Txt kind="note">{t("ag.g.how")}</Txt></Banner>
      <Button icon={<Plus color={c.onDark} size={18} />} title={t("ag.g.add")} onPress={() => router.push("/agency/guide/new")} />
      {error ? <Txt kind="error">{t(error)}</Txt> : null}
      {list === null && !error ? <Txt kind="muted">{t("ag.loading")}</Txt> : null}
      {list?.length === 0 ? <EmptyCard>{t("ag.g.empty")}</EmptyCard> : null}
      {list?.map((g) => (
        <Card key={g.id}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Thumb uri={g.photo_url} round letter={g.name.slice(0, 1)} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt kind="bold">{g.name}</Txt>
              {g.langs?.length > 0 ? <Txt kind="small">{g.langs.join(", ")}</Txt> : null}
              {g.phone ? <Txt kind="small">{`${g.phone} · ${t(g.show_phone ? "ag.g.phoneShown" : "ag.g.phoneHidden")}`}</Txt> : null}
              {!g.active ? <StatusBadgeText text={t("ag.g.inactive")} /> : null}
              {/* вошёл ли гид в свой кабинет (claim_guide в базе) */}
              {g.user_id ? <View style={{ flexDirection: "row" }}><PaidBadge text={t("ag.g.linked")} /></View> : g.email || g.phone ? <Txt kind="small">{t("ag.g.notLinked")}</Txt> : null}
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip Icon={Pencil} label={t("ag.edit")} onPress={() => router.push(`/agency/guide/${g.id}`)} />
            <Chip Icon={Trash2} label={t("ag.delete")} onPress={() => remove(g)} />
          </View>
        </Card>
      ))}
    </>
  );
}

// .ag-paid
function PaidBadge({ text }) {
  const c = useColors();
  return <Text style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.chip, overflow: "hidden", backgroundColor: c.successBg, ...FONT.heavy, fontSize: 11, color: c.success }}>{text}</Text>;
}

function StatusBadgeText({ text }) {
  const c = useColors();
  return (
    <View style={{ alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 3, borderRadius: RADIUS.chip, backgroundColor: c.bg2 }}>
      <Text style={{ ...FONT.bold, fontSize: 11, color: c.ink }}>{text}</Text>
    </View>
  );
}

// ── заявки ───────────────────────────────────────────
export function BookingsTab({ agency, tick, onUnread }) {
  const { t, money, plural, fmtDate } = useSettings();
  const c = useColors();
  const [list, setList] = useState(null);
  const [unread, setUnread] = useState({});
  const [filter, setFilter] = useState("new");
  const [error, setError] = useState(false);
  const [live, setLive] = useState(0); // новое событие → перечитать

  useEffect(() => {
    let off = false;
    Promise.all([fetchAgencyBookings(agency.id), fetchUnreadByBooking(agency.id).catch(() => ({}))])
      .then(([d, u]) => {
        if (off) return;
        setList(d);
        setUnread(u);
        setError(false);
      })
      .catch((err) => {
        console.warn(err);
        if (!off) setError(true);
      });
    return () => {
      off = true;
    };
  }, [agency.id, tick, live]);

  // новая заявка, отмена или сообщение — сразу, без перезагрузки
  useEffect(() => subscribeEvents(`agency-${agency.id}`, () => setLive((x) => x + 1)), [agency.id]);

  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0);
  const pendingCount = (list || []).filter((b) => b.status === "pending").length;
  useEffect(() => {
    onUnread?.(pendingCount + totalUnread);
  }, [pendingCount, totalUnread, onUnread]);

  const today = todayOsh();
  const shown = useMemo(() => filterBookings(list || [], filter, today), [list, filter, today]);

  return (
    <>
      <Segmented
        label={t("ag.tab.bookings")}
        value={filter}
        onChange={setFilter}
        options={[
          { value: "new", label: pendingCount ? `${t("ag.bk.new")} · ${pendingCount}` : t("ag.bk.new") },
          { value: "now", label: t("ag.bk.now") },
          { value: "soon", label: t("ag.bk.soon") },
          { value: "all", label: t("ag.bk.all") },
        ]}
      />
      {error ? <Txt kind="error">{t("ag.loadError")}</Txt> : null}
      {list === null && !error ? <Txt kind="muted">{t("ag.loading")}</Txt> : null}
      {list && shown.length === 0 ? (
        <EmptyCard>{t(emptyKey(filter, list.length))}</EmptyCard>
      ) : null}
      {(filter === "soon" ? byDay(shown) : [{ date: "", items: shown }]).map((day) => (
        <Fragment key={day.date}>
          {day.date ? <Txt kind="bold">{`${fmtDate(day.date)} · ${plural("pl.guests", day.guests)}`}</Txt> : null}
          {day.items.map((b) => {
            const seats = ["pending", "confirmed"].includes(b.status) && tripSeats(list, b);
            const wait = waitOf(b);
            return (
              <Pressable key={b.id} onPress={() => router.push(`/agency/booking/${b.id}`)}>
                <Card style={{ gap: 4 }}>
                  <Row>
                    <Txt kind="bold" style={{ flex: 1 }}>{b.tour?.title || b.tour_id}</Txt>
                    {b.paid_at ? <PaidBadge text={t("ag.bk.paid")} /> : null}
                    <StatusBadge kind="bk" status={b.status} />
                  </Row>
                  <Txt kind="small">
                    {`${fmtDate(b.date)}${b.meet_at || b.start_time ? `, ${timeOsh(b.meet_at) || b.start_time}` : ""} · ${plural("pl.guests", b.guests)} · ${b.total_usd == null ? t("price.request") : money(Number(b.total_usd))}`}
                  </Txt>
                  <Row>
                    <Txt style={{ fontSize: 13 }}>{b.name}</Txt>
                    {unread[b.id] > 0 ? (
                      <Row>
                        <MessageCircle color={c.accent} size={14} />
                        <Txt kind="error">{String(unread[b.id])}</Txt>
                      </Row>
                    ) : null}
                  </Row>
                  {seats ? <Txt kind="small">{t("ag.bk.seats", seats)}</Txt> : null}
                  {wait ? <Txt kind="reason">{t("ag.bk.wait", wait)}</Txt> : null}
                </Card>
              </Pressable>
            );
          })}
        </Fragment>
      ))}
    </>
  );
}
