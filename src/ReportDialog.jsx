// «Пожаловаться»: причина → отправлено. target — { kind, id } (src/reports-api.js). Телефон — mobile/lib/ReportSheet.js.
import { useEffect, useRef, useState } from "react";
import { useSettings } from "./settings-context";
import { REASONS, sendReport } from "./reports-api";
import "./ReportDialog.css";

export function ReportDialog({ target, onClose }) {
  const { t } = useSettings();
  const ref = useRef(null);
  const [state, setState] = useState(null); // null | "busy" | "sent" | "error"
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);

  async function pick(reason) {
    setState("busy");
    try {
      await sendReport(target, reason);
      setState("sent");
    } catch (err) {
      console.warn("Жалоба не ушла", err);
      setState("error");
    }
  }

  return (
    <dialog
      ref={ref}
      className="report"
      aria-labelledby="report-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => e.stopPropagation()} // Esc закрывает только это окно, а не чат под ним
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="report-body">
        <b id="report-title" role={state === "sent" ? "status" : undefined}>{t(state === "sent" ? "rep.sent" : "rep.title")}</b>
        {state !== "sent" &&
          REASONS.map((r) => (
            <button key={r} type="button" className="pill" disabled={state === "busy"} onClick={() => pick(r)}>{t(`rep.${r}`)}</button>
          ))}
        {state === "error" && <div className="form-error" role="alert">{t("rep.err")}</div>}
        <button type="button" className="cta ghost" onClick={onClose}>{t(state === "sent" ? "map.poi.close" : "common.cancel")}</button>
      </div>
    </dialog>
  );
}
