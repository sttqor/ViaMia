import { useEffect, useState } from "react";
import { useSettings } from "../../../src/settings-context";
import { fetchAudit, fetchFunnel } from "../../../src/agency/agency-api";
import { logStatusKey } from "../../../src/agency/booking-helpers";
import { dayOsh, timeOsh } from "./time";
import { Card, Title, Txt } from "./ui";

// журнал модерации — как src/agency/LogTab.jsx
const DAYS = 30;
const STEPS = ["view", "start", "created", "confirmed", "declined", "cancelled"];

export function LogTab() {
  const { t, fmtDate } = useSettings();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let off = false;
    Promise.all([fetchAudit(), fetchFunnel(DAYS)])
      .then(([rows, funnel]) => !off && setData({ rows, funnel }))
      .catch((err) => {
        console.warn(err);
        if (!off) setError(true);
      });
    return () => {
      off = true;
    };
  }, []);

  if (error) return <Txt kind="error">{t("ag.loadError")}</Txt>;
  if (!data) return <Txt kind="muted">{t("ag.loading")}</Txt>;

  return (
    <>
      <Card>
        <Title>{t("adm.f.title", { n: DAYS })}</Title>
        {STEPS.map((k) => <Txt key={k}>{`${t(`adm.f.${k}`)} — ${data.funnel[k]}`}</Txt>)}
      </Card>
      <Txt kind="small">{t("adm.log.hint")}</Txt>
      {data.rows.length === 0 ? <Card><Txt kind="muted">{t("adm.empty")}</Txt></Card> : null}
      {data.rows.map((r) => (
        <Card key={r.id}>
          <Txt kind="small">{`${fmtDate(dayOsh(r.at))}, ${timeOsh(r.at)} · ${t(`adm.who.${r.actor_role}`)}`}</Txt>
          <Txt kind="bold">{r.title}</Txt>
          <Txt>{`${t(logStatusKey(r.entity, r.old_status))} → ${t(logStatusKey(r.entity, r.new_status))}`}</Txt>
          {r.reason ? <Txt kind="reason">{`${t("ag.reason")}: ${r.reason}`}</Txt> : null}
        </Card>
      ))}
    </>
  );
}
