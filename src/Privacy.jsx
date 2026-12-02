// Экран политики конфиденциальности и условий использования: из профиля и по ссылкам /privacy, /terms (для магазинов).
import { ChevronLeft, Mail } from "lucide-react";
import { useSettings } from "./settings-context";
import { fallbackOf } from "./i18n";
import { PRIVACY, PRIVACY_UPDATED, SUPPORT_EMAIL } from "./privacy-text";
import { TERMS, TERMS_UPDATED } from "./terms-text";
import { PAYMENT, PAYMENT_UPDATED } from "./payment-text";

const DOCS = { privacy: [PRIVACY, PRIVACY_UPDATED], terms: [TERMS, TERMS_UPDATED], payment: [PAYMENT, PAYMENT_UPDATED] };

// shortcut: простые значки карт; когда Freedom Pay пришлёт официальный набор логотипов — заменить
export function PayLogos() {
  return (
    <div className="pay-logos" aria-label="Visa, Mastercard, Элкарт">
      <svg viewBox="0 0 64 40" aria-hidden="true"><rect width="64" height="40" rx="6" fill="#fff" stroke="#E8E0D4" /><text x="32" y="26" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="900" fontStyle="italic" fontSize="16" fill="#1A1F71">VISA</text></svg>
      <svg viewBox="0 0 64 40" aria-hidden="true"><rect width="64" height="40" rx="6" fill="#fff" stroke="#E8E0D4" /><circle cx="26" cy="20" r="11" fill="#EB001B" /><circle cx="38" cy="20" r="11" fill="#F79E1B" fillOpacity="0.9" /></svg>
      <svg viewBox="0 0 64 40" aria-hidden="true"><rect width="64" height="40" rx="6" fill="#fff" stroke="#E8E0D4" /><text x="32" y="25" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="800" fontSize="12" fill="#00843D">ЭЛКАРТ</text></svg>
    </div>
  );
}

export function PrivacyScreen({ onBack, kind = "privacy" }) {
  const { t, lang, fmtDate } = useSettings();
  const [texts, updated] = DOCS[kind];
  const doc = texts[lang] || texts[fallbackOf(lang)] || texts.en;
  return (
    <div className="gyg-scroll screen privacy">
      <div className="screen-head">
        <button className="icon-btn" onClick={onBack} aria-label={t("common.back")}>
          <ChevronLeft size={20} />
        </button>
        <span className="grow">
          <b>{doc.title}</b>
          <span className="muted t-xs">{t("privacy.updated", { date: fmtDate(updated) })}</span>
        </span>
      </div>
      <div className="screen-body">
        <p className="privacy-intro">{doc.intro}</p>
        {kind === "payment" && <PayLogos />}
        {doc.sections.map((s) => (
          <section key={s.h} className="privacy-sec">
            <h2>{s.h}</h2>
            {s.p.map((x) => (
              <p key={x}>{x}</p>
            ))}
          </section>
        ))}
        <span className="orn-band privacy-orn" aria-hidden="true" />
        <a className="cta ghost privacy-mail" href={`mailto:${SUPPORT_EMAIL}`}>
          <Mail size={16} /> {SUPPORT_EMAIL}
        </a>
      </div>
    </div>
  );
}
