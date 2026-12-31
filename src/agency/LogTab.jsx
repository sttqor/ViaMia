// Журнал модерации: воронка за 30 дней и кто какой статус сменил. Телефон — mobile/lib/agency/LogTab.js.
import { useEffect, useState } from "react";
import { useSettings } from "../settings-context";
import { fetchAudit, fetchFunnel } from "./agency-api";
import { dayOsh, logStatusKey, timeOsh } from "./booking-helpers";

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

  if (error) return <div className="form-error" role="alert">{t("ag.loadError")}</div>;
  if (!data) return <div className="ag-empty">{t("ag.loading")}</div>;

  return (
    <>
      <section className="card ag-panel">
        <h2>{t("adm.f.title", { n: DAYS })}</h2>
        {STEPS.map((k) => <span key={k} className="t-sm">{t(`adm.f.${k}`)} — <b>{data.funnel[k]}</b></span>)}
      </section>
      <p className="ag-hint">{t("adm.log.hint")}</p>
      {data.rows.length === 0 && <div className="card ag-empty">{t("adm.empty")}</div>}
      {data.rows.map((r) => (
        <section key={r.id} className="card ag-panel">
          <span className="muted t-sm">{fmtDate(dayOsh(r.at))}, {timeOsh(r.at)} · {t(`adm.who.${r.actor_role}`)}</span>
          <b>{r.title}</b>
          <span className="t-sm">{t(logStatusKey(r.entity, r.old_status))} → {t(logStatusKey(r.entity, r.new_status))}</span>
          {r.reason && <span className="ag-reason">{t("ag.reason")}: {r.reason}</span>}
        </section>
      ))}
    </>
  );
}
