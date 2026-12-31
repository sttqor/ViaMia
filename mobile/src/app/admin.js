import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, ScrollView, Text, View } from "react-native";
import { Image } from "expo-image";
import * as Clipboard from "expo-clipboard";
import { BadgeCheck, Ban, FileText, Search, X } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useContent } from "../../../src/content-context";
import { pathText } from "../../../src/cities";
import { useAuth } from "../../../src/auth-context";
import { durationMinutes } from "../../../src/i18n";
import { prettyPhone } from "../../../src/phone";
import { fetchAgencies, fetchIsAdmin, fetchToursForReview, reviewAgency, reviewTour, setPause } from "../../../src/agency/agency-api";
import { LogTab } from "../../lib/agency/LogTab";
import { LoginForm } from "../../lib/LoginForm";
import { Button, IconButton, Segmented } from "../../lib/ui";
import { FONT, useColors } from "../../lib/theme";
import { LogoutButton, useFocusTick } from "../../lib/agency/Gate";
import { useRoles } from "../../lib/roles";
import { router } from "expo-router";
import { Building2 } from "lucide-react-native";
import { BookingsTab } from "../../lib/agency/tabs";
import { PaymentsTab } from "../../lib/agency/PaymentsTab";
import { ReportsTab } from "../../lib/agency/ReportsTab";
import { openDoc } from "../../lib/agency/files";
import { AgScreen, Banner, Card, Chip, Field, Input, KV, Row, StatusBadge, Title, Txt } from "../../lib/agency/ui";

// модерация платформы — как src/agency/AdminApp.jsx. Доступ — только тем, кто в public.admins; права проверяет база
const NO_AGENCY = { id: null }; // заявки на туры, у агентства которых нет кабинета

export default function AdminScreen() {
  const { t } = useSettings();
  const { enabled, user, signOut } = useAuth();
  // ответ привязан к аккаунту: сменили аккаунт — снова «проверяем»
  const [check, setCheck] = useState({ for: null, admin: false });
  const admin = user && check.for === user.id ? check.admin : null;
  const [tab, setTab] = useState("agencies");
  const roles = useRoles();
  const tick = useFocusTick(); // вернулись из карточки заявки — перечитать список
  const c = useColors();

  useEffect(() => {
    if (!user) return;
    let off = false;
    fetchIsAdmin()
      .then((v) => !off && setCheck({ for: user.id, admin: v }))
      .catch(() => !off && setCheck({ for: user.id, admin: false }));
    return () => {
      off = true;
    };
  }, [user]);

  const title = t("adm.title");
  if (!enabled) return <AgScreen title={title}><Banner><Txt>{t("ag.noBackend")}</Txt></Banner></AgScreen>;
  if (!user) return <AgScreen title={title}><LoginForm why="agency" /></AgScreen>;
  const who = user.email || prettyPhone(user.phone);
  // у админа со своим агентством — переход в его кабинет
  const right = (
    <>
      {roles.agency && (
        <IconButton label={t("ag.brand")} onPress={() => router.push("/agency")}>
          <Building2 color={c.ink} size={18} />
        </IconButton>
      )}
      <LogoutButton />
    </>
  );
  const screen = (children) => <AgScreen root={roles.home === "/admin"} title={title} sub={who} right={right}>{children}</AgScreen>;

  if (admin === null) return screen(<Txt kind="muted">{t("ag.loading")}</Txt>);
  if (!admin) {
    return screen(
      <>
        <Banner tone="bad" title={t("adm.denied")}>
          <Txt>{t("adm.deniedAs", { who })}</Txt>
          <Txt>{t("adm.deniedHint")}</Txt>
        </Banner>
        <Button title={t("adm.switchAccount")} onPress={() => signOut().then(() => router.replace("/"))} />
      </>
    );
  }
  return screen(
    <>
      <Segmented label={title} value={tab} onChange={setTab} options={[{ value: "agencies", label: t("adm.tab.agencies") }, { value: "tours", label: t("adm.tab.tours") }, { value: "leads", label: t("ag.tab.bookings") }, { value: "payments", label: t("adm.tab.payments") }, { value: "reports", label: t("adm.tab.reports") }, { value: "log", label: t("adm.tab.log") }]} />
      {tab === "agencies" && <AgenciesReview />}
      {tab === "tours" && <ToursReview />}
      {tab === "leads" && <BookingsTab agency={NO_AGENCY} tick={tick} />}
      {tab === "payments" && <PaymentsTab />}
      {tab === "reports" && <ReportsTab />}
      {tab === "log" && <LogTab />}
    </>
  );
}

function useList(fetcher) {
  const [list, setList] = useState(null);
  const [error, setError] = useState(false);
  const [key, setKey] = useState(0);
  useEffect(() => {
    let off = false;
    fetcher()
      .then((d) => !off && (setError(false), setList(d)))
      .catch((err) => {
        console.warn(err);
        if (!off) setError(true);
      });
    return () => {
      off = true;
    };
  }, [fetcher, key]);
  return { list, error, load: () => setKey((k) => k + 1) };
}

// отказ / блок / снятие — с причиной: агентство увидит её в кабинете (в вебе — window.prompt)
function useReview(review, okStatus) {
  const { t } = useSettings();
  const [asking, setAsking] = useState(null); // { id, row, status }
  const [reason, setReason] = useState("");
  // row — строка, которую видит админ: агентство успело поправить → не трогаем
  async function act(row, status, why, done) {
    if (status !== okStatus && !why) {
      setAsking({ id: row.id, row, status });
      setReason("");
      return;
    }
    try {
      await review(row, status, why);
      setAsking(null);
      done();
    } catch (err) {
      console.warn(err);
      Alert.alert(t(!err.stale ? "ag.loadError" : okStatus === "published" ? "adm.stale" : "adm.staleAgency"));
      if (err.stale) {
        setAsking(null);
        done();
      }
    }
  }
  return { asking, reason, setReason, act, cancel: () => setAsking(null) };
}

async function pause(t, kind, row, done) {
  try {
    await setPause(kind, row.id, !row.paused_at);
    done();
  } catch (err) {
    console.warn(err);
    Alert.alert(t("ag.saveError"));
  }
}

function ReasonBox({ r, label, done }) {
  const { t } = useSettings();
  return (
    <Card style={{ padding: 12 }}>
      <Field label={t("adm.reasonPrompt")} required>
        <Input multiline rows={2} value={r.reason} onChangeText={r.setReason} maxLength={300} />
      </Field>
      <Row style={{ justifyContent: "flex-start", flexWrap: "wrap" }}>
        <Chip on label={label} disabled={!r.reason.trim()} onPress={() => r.act(r.asking.row, r.asking.status, r.reason.trim(), done)} />
        <Chip label={t("common.cancel")} onPress={r.cancel} />
      </Row>
    </Card>
  );
}

function ListState({ list, error, empty }) {
  const { t } = useSettings();
  if (error) return <Txt kind="error">{t("ag.loadError")}</Txt>;
  if (list === null) return <Txt kind="muted">{t("ag.loading")}</Txt>;
  return empty ? <Card><Txt kind="muted">{t("adm.empty")}</Txt></Card> : null;
}

function AgenciesReview() {
  const { t, fmtDate } = useSettings();
  const c = useColors();
  const { list, error, load } = useList(fetchAgencies);
  const [filter, setFilter] = useState("pending");
  const r = useReview(reviewAgency, "approved");
  // одобренное, но сменившее название или логотип — снова ждёт проверки
  const recheck = (a) => a.status === "approved" && !a.verified;
  const shown = (list || []).filter((a) => filter === "all" || a.status === filter || (filter === "pending" && recheck(a)));

  return (
    <>
      <Segmented label={t("adm.tab.agencies")} value={filter} onChange={setFilter} options={["pending", "approved", "rejected", "all"].map((v) => ({ value: v, label: t(`adm.f.${v}`) }))} />
      <ListState list={list} error={error} empty={shown.length === 0} />
      {shown.map((a) => (
        <Card key={a.id}>
          <Row>
            <Title>{a.name}</Title>
            <StatusBadge kind="agency" status={a.status} />
          </Row>
          <KV
            rows={[
              ["ag.f.legal", a.legal_name],
              ["ag.f.inn", a.inn],
              ["ag.f.license", a.license_no],
              ["ag.f.address", a.address],
              ["ag.f.phone", a.phone],
              ["ag.f.telegram", a.telegram],
              ["ag.f.email", a.email],
              ["ag.f.website", a.website],
              ["ag.f.founded", a.founded_year],
              ["ag.f.tourists", a.tourists_per_year],
              ["adm.created", fmtDate(a.created_at.slice(0, 10))],
            ]}
          />
          {a.about ? <Txt kind="muted">{a.about}</Txt> : null}
          <Txt kind="small">{t("adm.innCheck")}</Txt>
          {/* у ГНС нет открытого API — открываем поиск по ИНН, как на сайте (src/agency/AdminApp.jsx) */}
          {a.inn ? (
            <View style={{ flexDirection: "row" }}>
              <Chip Icon={Search} label={t("adm.innSearch")} onPress={() => {
                Clipboard.setStringAsync(a.inn).catch(() => {}); // номер вставить в кабинет salyk.kg
                Linking.openURL(`https://www.google.com/search?q=${encodeURIComponent(`ИНН ${a.inn}`)}`);
              }} />
            </View>
          ) : null}
          {a.doc_paths.length === 0 ? <Txt kind="reason">{t("adm.noDocs")}</Txt> : null}
          {a.doc_paths.map((p, i) => (
            <Pressable key={p} onPress={() => openDoc(p)} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 36 }}>
              <FileText color={c.muted} size={16} />
              <Text style={{ ...FONT.bold, fontSize: 13, color: c.ink, textDecorationLine: "underline" }}>{t("ag.f.docN", { n: i + 1 })}</Text>
            </Pressable>
          ))}
          {a.reject_reason ? <Txt kind="reason">{`${t("ag.reason")}: ${a.reject_reason}`}</Txt> : null}
          {recheck(a) ? <Txt kind="reason">{t("adm.recheck")}</Txt> : null}
          {a.paused_at ? <Txt kind="reason">{t("adm.log.paused")}</Txt> : null}
          {r.asking?.id === a.id ? (
            <ReasonBox r={r} label={t(r.asking.status === "blocked" ? "adm.block" : "adm.reject")} done={load} />
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {a.status !== "approved" || recheck(a) ? <Chip on Icon={BadgeCheck} label={t("adm.approve")} onPress={() => r.act(a, "approved", null, load)} /> : null}
              {a.status !== "rejected" && <Chip Icon={X} label={t("adm.reject")} onPress={() => r.act(a, "rejected", null, load)} />}
              {a.status !== "blocked" && <Chip Icon={Ban} label={t("adm.block")} onPress={() => r.act(a, "blocked", null, load)} />}
              {a.paused_at || a.status === "approved" ? <Chip label={t(a.paused_at ? "adm.resume" : "adm.pauseAgency")} onPress={() => pause(t, "agency", a, load)} /> : null}
            </View>
          )}
        </Card>
      ))}
    </>
  );
}

function ToursReview() {
  const { t, money, fmtDuration } = useSettings();
  const { cityName } = useContent();
  const c = useColors();
  const { list, error, load } = useList(fetchToursForReview);
  const [filter, setFilter] = useState("review");
  const r = useReview(reviewTour, "published");
  const shown = (list || []).filter((x) => filter === "all" || x.status === filter);
  const link = (url, label) => (
    <Pressable onPress={() => Linking.openURL(/^https?:/i.test(url) ? url : `https://${url}`).catch(() => {})}>
      <Text style={{ ...FONT.bold, fontSize: 13, color: c.accent, textDecorationLine: "underline" }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );

  return (
    <>
      <Segmented label={t("adm.tab.tours")} value={filter} onChange={setFilter} options={["review", "published", "all"].map((v) => ({ value: v, label: t(`adm.t.${v}`) }))} />
      <ListState list={list} error={error} empty={shown.length === 0} />
      {shown.map((x) => (
        <Card key={x.id}>
          <Row>
            <Title>{x.title}</Title>
            <StatusBadge kind="tour" status={x.status} />
          </Row>
          <Row style={{ justifyContent: "flex-start", flexWrap: "wrap" }}>
            <Txt kind="bold">{x.agency?.name}</Txt>
            {x.agency ? <StatusBadge kind="agency" status={x.agency.status} /> : null}
          </Row>
          {x.agency && x.agency.status !== "approved" ? <Txt kind="reason">{t("adm.agencyNotApproved")}</Txt> : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {x.images.map((u) => (
              <Pressable key={u} onPress={() => Linking.openURL(u).catch(() => {})}>
                <Image source={u} style={{ width: 96, height: 96, borderRadius: 14, backgroundColor: c.bg2 }} contentFit="cover" />
              </Pressable>
            ))}
          </ScrollView>
          <Txt kind="small">
            {[x.type, x.place, fmtDuration(durationMinutes(x.duration)), x.price == null ? t("price.request") : money(Number(x.price)), x.langs, x.group_size].filter(Boolean).join(" · ")}
          </Txt>
          <Txt><Txt kind="bold">{`${t("ag.t.path")}: `}</Txt>{pathText(x, cityName, t)}</Txt>
          {x.description ? <Txt>{x.description}</Txt> : null}
          {x.highlights.map((h) => <Txt key={h}>{`• ${h}`}</Txt>)}
          {x.includes.length > 0 ? <Txt kind="small">{`✓ ${x.includes.join(" · ")}`}</Txt> : null}
          {x.itinerary?.length > 0 ? <Txt kind="bold">{t("ag.t.plan")}</Txt> : null}
          {(x.itinerary || []).map((p, i) => <Txt key={i}>{p.time ? `${p.time} — ${p.title}` : p.title}</Txt>)}
          <Txt><Txt kind="bold">{`${t("ag.t.freeCancel")}: `}</Txt>{t(x.free_cancel ? "adm.yes" : "adm.no")}</Txt>
          <Txt><Txt kind="bold">{`${t("detail.meeting")}: `}</Txt>{x.meeting}</Txt>
          {link(`https://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lng}#map=17/${x.lat}/${x.lng}`, `${t("adm.onMap")} ↗`)}
          {x.source_url ? link(x.source_url, x.source_url) : null}
          {x.reject_reason ? <Txt kind="reason">{`${t("ag.reason")}: ${x.reject_reason}`}</Txt> : null}
          {x.paused_at ? <Txt kind="reason">{t("adm.log.paused")}</Txt> : null}
          {r.asking?.id === x.id ? (
            <ReasonBox r={r} label={x.status === "published" ? t("adm.unpublish") : t("adm.reject")} done={load} />
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {x.status !== "published" && x.price > 0 && <Chip on Icon={BadgeCheck} label={t("adm.publish")} onPress={() => r.act(x, "published", null, load)} />}
              {x.status !== "rejected" && <Chip Icon={X} label={x.status === "published" ? t("adm.unpublish") : t("adm.reject")} onPress={() => r.act(x, "rejected", null, load)} />}
              {x.paused_at || x.status === "published" ? <Chip label={t(x.paused_at ? "adm.resume" : "adm.pause")} onPress={() => pause(t, "tour", x, load)} /> : null}
            </View>
          )}
        </Card>
      ))}
    </>
  );
}
