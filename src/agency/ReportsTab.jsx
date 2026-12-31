// Жалобы в модерации: чат «рядом», чат брони, отзывы, туры. Телефон — mobile/lib/agency/ReportsTab.js.
import { useEffect, useState } from "react";
import { useSettings } from "../settings-context";
import { fetchReports, resolveReport } from "../reports-api";
import { setPause } from "./agency-api";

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

  async function resolve({ id, kind }, remove) {
    if (remove && !window.confirm(t(kind === "tour" ? "adm.r.confirmTour" : "adm.r.confirm"))) return;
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

  return (
    <>
      <p className="ag-hint">{t("adm.r.hint")}</p>
      {error && <div className="form-error" role="alert">{t(error)}</div>}
      {!list && !error && <div className="ag-empty">{t("ag.loading")}</div>}
      {list?.length === 0 && <div className="card ag-empty">{t("adm.empty")}</div>}
      {list?.map((r) => (
        <section key={r.id} className="card ag-panel">
          <b>{t(`rep.${r.reason}`)}</b>
          <span className="muted t-sm">{[t(`adm.r.${r.kind}`), r.context, fmtDate(r.created_at.slice(0, 10))].filter(Boolean).join(" · ")}</span>
          <p className="body-text t-sm" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{r.body}</p>
          <div className="row wrap gap-6">
            <button className="pill on" disabled={busy === r.id} onClick={() => resolve(r, true)}>{t(r.kind === "tour" ? "adm.r.removeTour" : "adm.r.remove")}</button>
            {r.kind === "tour" && (
              <button className="pill" disabled={hidden.includes(r.target_id)} onClick={() => hide(r.target_id)}>
                {t(hidden.includes(r.target_id) ? "adm.log.paused" : "adm.pause")}
              </button>
            )}
            <button className="pill" disabled={busy === r.id} onClick={() => resolve(r, false)}>{t("adm.r.keep")}</button>
          </div>
        </section>
      ))}
    </>
  );
}
