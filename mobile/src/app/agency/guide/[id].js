import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { Upload } from "lucide-react-native";
import { useSettings } from "../../../../../src/settings-context";
import { upcomingDates } from "../../../../../src/data";
import { weekdayShort } from "../../../../../src/i18n";
import { futureDays, guideDayNote, todayOsh, toggleDay } from "../../../../../src/agency/booking-helpers";
import { DateRow } from "../../../../lib/booking/DateRow";
import { useGuideTrips } from "../../../../../src/agency/useGuideTrips";
import { fetchGuides, removePhoto, saveGuide, uploadPhoto } from "../../../../../src/agency/agency-api";
import { Button } from "../../../../lib/ui";
import { FONT, useColors } from "../../../../lib/theme";
import { AgencyGate, NoAgency } from "../../../../lib/agency/Gate";
import { pickImages } from "../../../../lib/agency/files";
import { useLeaveGuard } from "../../../../lib/agency/useLeaveGuard";
import { AgScreen, Card, Chip, Field, Input, Toggle, Txt } from "../../../../lib/agency/ui";

// гид агентства: добавить / изменить — как GuideForm в src/agency/GuidesTab.jsx. id = "new" — новый
const EMPTY = { name: "", photo_url: "", langs: "", phone: "", email: "", show_phone: false, active: true, days_off: [] };

export default function GuideScreen() {
  const { id } = useLocalSearchParams();
  const { t } = useSettings();
  return <AgencyGate title={t("ag.tab.guides")}>{({ agency }) => (agency ? <Loader agency={agency} id={String(id)} /> : <NoAgency />)}</AgencyGate>;
}

function Loader({ agency, id }) {
  const { t } = useSettings();
  const [g, setG] = useState(id === "new" ? null : undefined);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (id === "new") return;
    let off = false;
    fetchGuides(agency.id)
      .then((d) => {
        if (off) return;
        const row = d.find((x) => x.id === id);
        row ? setG(row) : setFailed(true);
      })
      .catch(() => !off && setFailed(true));
    return () => {
      off = true;
    };
  }, [agency.id, id]);
  if (failed) return <AgScreen title={t("ag.tab.guides")}><Txt kind="error">{t("ag.loadError")}</Txt></AgScreen>;
  if (g === undefined) return <AgScreen title={t("ag.tab.guides")}><Txt kind="muted">{t("ag.loading")}</Txt></AgScreen>;
  return <GuideForm agency={agency} guide={g} />;
}

function GuideForm({ agency, guide }) {
  const { t, lang, plural } = useSettings();
  const trips = useGuideTrips(guide?.id);
  const dates = useMemo(() => upcomingDates(), []);
  const c = useColors();
  const [start] = useState(() => (guide ? { ...guide, langs: (guide.langs || []).join(", "), phone: guide.phone || "", email: guide.email || "", photo_url: guide.photo_url || "" } : EMPTY));
  const [f, setF] = useState(start);
  const allowLeave = useLeaveGuard(JSON.stringify(f) !== JSON.stringify(start));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  async function pickPhoto() {
    setBusy(true);
    try {
      const [file] = await pickImages();
      if (!file) return;
      const url = await uploadPhoto(agency.id, file);
      if (f.photo_url && f.photo_url !== guide?.photo_url) removePhoto(f.photo_url).catch(() => {});
      setF((x) => ({ ...x, photo_url: url }));
    } catch (err) {
      console.warn(err);
      setError("ag.g.photoError");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (f.name.trim().length < 2) return setError("ag.g.nameRequired");
    setBusy(true);
    setError(null);
    try {
      await saveGuide(
        agency.id,
        {
          name: f.name.trim(),
          photo_url: f.photo_url || null,
          langs: f.langs.split(/[,;]/).map((s) => s.trim()).filter(Boolean),
          phone: f.phone.trim() || null,
          email: f.email.trim() || null,
          show_phone: f.show_phone,
          active: f.active,
          days_off: futureDays(f.days_off, todayOsh()),
        },
        guide?.id
      );
      allowLeave();
      router.back();
    } catch (err) {
      console.warn(err);
      setError("ag.saveError");
      setBusy(false);
    }
  }

  return (
    <AgScreen title={t(guide ? "ag.g.editTitle" : "ag.g.add")}>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          {f.photo_url ? (
            <Image source={f.photo_url} style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.bg2 }} contentFit="cover" />
          ) : (
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.bg2, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ ...FONT.heavy, fontSize: 22, color: c.muted }}>{(f.name || "?").slice(0, 1)}</Text>
            </View>
          )}
          <Chip Icon={Upload} label={t("ag.g.photo")} onPress={pickPhoto} disabled={busy} />
        </View>
        {/* гид вошёл в кабинет — его фото из профиля заменяет загруженное здесь (guide_photo_sync в базе) */}
        {guide?.user_id ? <Txt kind="small">{t("ag.g.photoFromProfile")}</Txt> : null}
        <Field label={t("ag.g.name")} required><Input value={f.name} onChangeText={set("name")} maxLength={80} /></Field>
        <Field label={t("ag.g.langs")} hint={t("ag.g.langsHint")}><Input value={f.langs} onChangeText={set("langs")} /></Field>
        <Field label={t("ag.g.phone")}><Input value={f.phone} onChangeText={set("phone")} keyboardType="phone-pad" maxLength={40} /></Field>
        <Field label={t("ag.g.email")} hint={t("ag.g.loginHint")}><Input value={f.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none" autoComplete="off" maxLength={120} /></Field>
        <Toggle label={t("ag.g.showPhone")} value={f.show_phone} onChange={set("show_phone")} />
        <Toggle label={t("ag.g.active")} value={f.active} onChange={set("active")} />
        <Field label={t("ag.g.daysOff")} hint={t("ag.g.daysOffHint")}>
          <DateRow
            dates={dates}
            value={null}
            onChange={(key) => setF((x) => ({ ...x, days_off: toggleDay(x.days_off, key) }))}
            dayLabel={(d) => weekdayShort(d.date, lang)}
            noteOf={(key) => guideDayNote(key, f.days_off, trips, { t, plural })}
          />
        </Field>
        {error ? <Txt kind="error">{t(error)}</Txt> : null}
        <Button title={t("ag.save")} onPress={save} disabled={busy} />
        <Button secondary title={t("common.cancel")} onPress={() => router.back()} />
      </Card>
    </AgScreen>
  );
}
