// Жалобы в модерации: чат «рядом», чат брони, отзывы. Телефон — mobile/lib/agency/ReportsTab.js.
import { useEffect, useState } from "react";
import { useSettings } from "../settings-context";
import { fetchReports, resolveReport } from "../reports-api";

export function ReportsTab() {
  const { t, fmtDate } = useSettings();
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);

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
    if (remove && !window.confirm(t("adm.r.confirm"))) return;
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
            <button className="pill on" disabled={busy === r.id} onClick={() => resolve(r.id, true)}>{t("adm.r.remove")}</button>
            <button className="pill" disabled={busy === r.id} onClick={() => resolve(r.id, false)}>{t("adm.r.keep")}</button>
          </div>
        </section>
      ))}
    </>
  );
}
