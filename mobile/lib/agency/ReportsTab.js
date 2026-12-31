import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { useSettings } from "../../../src/settings-context";
import { fetchReports, resolveReport } from "../../../src/reports-api";
import { setPause } from "../../../src/agency/agency-api";
import { Card, Chip, Txt } from "./ui";

// жалобы в модерации — как src/agency/ReportsTab.jsx
export function ReportsTab() {
  const { t, fmtDate } = useSettings();
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [hidden, setHidden] = useState([]); // туры, скрытые отсюда

  async function hide(id) {
    setError(null);
    try {
      await setPause("tour", id, true);
      setHidden((h) => [...h, id]);
    } catch (err) {
      console.warn(err);
      setError("ag.saveError");
    }
  }

  useEffect(() => {
    let off = false;
    fetchReports()
      .then((d) => !off && setList(d))
      .catch((err) => {
        console.warn(err);
        if (!off) setError("ag.loadError");
      });
    return () => {
      off = true;
    };
  }, []);

  async function resolve(id, remove) {
    setBusy(id);
    setError(null);
    try {
      await resolveReport(id, remove);
      setList((l) => l.filter((r) => r.id !== id));
    } catch (err) {
      console.warn(err);
      setError("ag.saveError");
    }
    setBusy(null);
  }
  const removeKey = (r) => (r.kind === "tour" ? "adm.r.removeTour" : "adm.r.remove");
  const askRemove = (r) =>
    Alert.alert(t(removeKey(r)), t(r.kind === "tour" ? "adm.r.confirmTour" : "adm.r.confirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t(removeKey(r)), style: "destructive", onPress: () => resolve(r.id, true) },
    ]);

  return (
    <>
      <Txt kind="small">{t("adm.r.hint")}</Txt>
      {error ? <Txt kind="error">{t(error)}</Txt> : null}
      {!list && !error ? <Txt kind="muted">{t("ag.loading")}</Txt> : null}
      {list?.length === 0 ? <Card><Txt kind="muted">{t("adm.empty")}</Txt></Card> : null}
      {list?.map((r) => (
        <Card key={r.id}>
          <Txt kind="bold">{t(`rep.${r.reason}`)}</Txt>
          <Txt kind="small">{[t(`adm.r.${r.kind}`), r.context, fmtDate(r.created_at.slice(0, 10))].filter(Boolean).join(" · ")}</Txt>
          <Txt>{r.body}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Chip on label={t(removeKey(r))} disabled={busy === r.id} onPress={() => askRemove(r)} />
            {r.kind === "tour" ? <Chip label={t(hidden.includes(r.target_id) ? "adm.log.paused" : "adm.pause")} disabled={hidden.includes(r.target_id)} onPress={() => hide(r.target_id)} /> : null}
            <Chip label={t("adm.r.keep")} disabled={busy === r.id} onPress={() => resolve(r.id, false)} />
          </View>
        </Card>
      ))}
    </>
  );
}
