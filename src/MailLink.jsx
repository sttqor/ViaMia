import { useCallback, useState } from "react";
import { useSettings } from "./settings-context";
import { SUPPORT_EMAIL } from "./privacy-text";
import { Toast } from "./Toast";

const WAIT_MS = 1500; // почта за это время уже закрыла бы страницу

// «Написать в поддержку»: открывает почту с нашим адресом. Почты на устройстве нет — браузер молчит, тогда адрес уже скопирован.
export function MailLink({ subject, className, children }) {
  const { t } = useSettings();
  const [copied, setCopied] = useState(false);
  const hide = useCallback(() => setCopied(false), []);

  function onClick() {
    navigator.clipboard?.writeText(SUPPORT_EMAIL).then(
      () => setTimeout(() => document.visibilityState === "visible" && document.hasFocus() && setCopied(true), WAIT_MS),
      () => {}, // копировать не дали — адрес и так написан в строке
    );
  }
  return (
    <>
      <a className={className} href={`mailto:${SUPPORT_EMAIL}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`} onClick={onClick}>
        {children}
      </a>
      <Toast show={copied} onHide={hide} ms={4000}>{t("mail.copied", { mail: SUPPORT_EMAIL })}</Toast>
    </>
  );
}
