import { useSettings } from "../settings-context";

// Платили из приложения, а Freedom Pay вернул в браузер: здесь можно только вернуться в приложение
export function PayBackView({ code, ok }) {
  const { t } = useSettings();
  return (
    <div className="gyg-app ornament-bg">
      <div className="screen-body">
        <div className="card panel mt-16">
          <b>{t(ok ? "ticket.payChecking" : "ticket.payFailed")}</b>
          <a className="cta mt-16" href={`viamia://ticket/${encodeURIComponent(code)}?paid=${ok ? 1 : 0}`}>{t("ticket.openApp")}</a>
        </div>
      </div>
    </div>
  );
}
