// Журнал модерации: воронка за 30 дней и кто какой статус сменил. Телефон — mobile/lib/agency/LogTab.js.
import { useEffect, useState } from "react";
import { useContent } from "../content-context";
import { useSettings } from "../settings-context";
import { USAGE, fetchAudit, fetchFunnel, fetchUsage } from "./agency-api";
import { dayOsh, logStatusKey, timeOsh } from "./booking-helpers";

const DAYS = 30;
const STEPS = ["view", "start", "created", "confirmed", "declined", "cancelled"];

export function LogTab() {
  const { t, fmtDate } = useSettings();
  const { cityName } = useContent();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let off = false;
    Promise.all([fetchAudit(), fetchFunnel(DAYS), fetchUsage(DAYS)])
      .then(([rows, funnel, usage]) => !off && setData({ rows, funnel, usage }))
      .catch((err) => {
        console.warn(err);
        if (!off) setError(true);
      });
    return () => {
      off = true;
    };
  }, []);

  if (error) return <div className="form-error" role="alert">{t("ag.loadError")}</div>;
  const perCity = (cities) => cities.map(([id, n]) => `${cityName(id)} ${n}`).join(", ");
  if (!data) return <div className="ag-empty">{t("ag.loading")}</div>;

  return (
    <>
      <section className="card ag-panel">
        <h2>{t("adm.f.title", { n: DAYS })}</h2>
        {STEPS.map((k) => <span key={k} className="t-sm">{t(`adm.f.${k}`)} — <b>{data.funnel[k]}</b></span>)}
      </section>
      <section className="card ag-panel">
        <h2>{t("adm.u.title", { n: DAYS })}</h2>
        {USAGE.map((k) => <span key={k} className="t-sm">{t(`adm.u.${k}`)} — <b>{data.usage[k].n}</b> <span className="muted">{perCity(data.usage[k].cities)}</span></span>)}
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
