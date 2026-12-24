// Оплаты в модерации: что вернуть руками и оплаченные брони. Отменить оплаченную может только админ (admin_cancel_paid).
import { useEffect, useState } from "react";
import { useSettings } from "../settings-context";
import { NotifsRow } from "../NotifsRow.jsx";
import { StatusBadge } from "./ui";
import { cancelPaidBooking, fetchPayments, markRefunded } from "./agency-api";

export function PaymentsTab() {
  const { t, fmtDate } = useSettings();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let off = false;
    fetchPayments()
      .then((d) => !off && setData(d))
      .catch((err) => {
        console.warn(err);
        if (!off) setError("ag.loadError");
      });
    return () => {
      off = true;
    };
  }, [tick]);

  async function run(id, question, action) {
    if (!window.confirm(t(question))) return;
    setBusy(id);
    setError(null);
    try {
      await action();
      setTick((x) => x + 1);
    } catch (err) {
      console.warn(err);
      setError("ag.saveError");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <p className="ag-hint">{t("adm.p.hint")}</p>
      <section className="card ag-panel"><NotifsRow /></section>
      {error && <div className="form-error" role="alert">{t(error)}</div>}
      {!data && !error && <div className="ag-empty">{t("ag.loading")}</div>}
      {data?.refunds.length > 0 && <h2>{t("adm.p.refunds")}</h2>}
      {data?.refunds.map(({ id, payload: p }) => (
        <section key={id} className="card ag-panel">
          <b>{p.amount} {p.currency} · {t(`adm.p.${p.why}`)}</b>
          <span className="t-sm">{p.tour} · {fmtDate(p.date)} · {p.code}</span>
          <span className="muted t-sm">{t("adm.p.payment")}: {p.payment}</span>
          {p.done ? (
            <span className="muted t-sm">{t("adm.p.returned")}</span>
          ) : (
            <button className="pill" disabled={busy === id} onClick={() => run(id, "adm.p.doneConfirm", () => markRefunded(p.payment))}>{t("adm.p.done")}</button>
          )}
        </section>
      ))}
      {data && <h2>{t("adm.p.paid")}</h2>}
      {data?.paid.length === 0 && <div className="card ag-empty">{t("adm.empty")}</div>}
      {data?.paid.map((b) => (
        <section key={b.id} className="card ag-panel">
          <div className="row between gap-6">
            <b>{b.tour?.title || b.tour_id}</b>
            <StatusBadge kind="bk" status={b.status} />
          </div>
          <span className="t-sm">{[b.agency?.name, fmtDate(b.date), b.name, b.contact].filter(Boolean).join(" · ")}</span>
          <span className="muted t-sm">{b.paid_amount} {b.paid_currency} · {b.code} · {t("adm.p.payment")}: {b.payment_id}</span>
          {b.status === "confirmed" && (
            <button className="pill" disabled={busy === b.id} onClick={() => run(b.id, "adm.p.confirm", () => cancelPaidBooking(b.id))}>{t("adm.p.cancel")}</button>
          )}
        </section>
      ))}
    </>
  );
}
