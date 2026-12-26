// Экран политики конфиденциальности и условий использования: из профиля и по ссылкам /privacy, /terms (для магазинов).
import { ChevronLeft, Mail } from "lucide-react";
import { useSettings } from "./settings-context";
import { fallbackOf } from "./i18n";
import { MailLink } from "./MailLink.jsx";
import { PRIVACY, PRIVACY_UPDATED, SUPPORT_EMAIL } from "./privacy-text";
import { TERMS, TERMS_UPDATED } from "./terms-text";
import { PAYMENT, PAYMENT_UPDATED } from "./payment-text";
import { AGENCY_TERMS, AGENCY_TERMS_UPDATED } from "./agency-terms-text";

const DOCS = {
  privacy: [PRIVACY, PRIVACY_UPDATED],
  terms: [TERMS, TERMS_UPDATED],
  payment: [PAYMENT, PAYMENT_UPDATED],
  "agency-terms": [AGENCY_TERMS, AGENCY_TERMS_UPDATED],
};

// официальные логотипы с freedompay.kg/anketa
const PAY_LOGOS = [["visa", "Visa"], ["mastercard", "Mastercard"], ["elcard", "Элкарт"]];

function PayLogos() {
  return (
    <div className="pay-logos">
      {PAY_LOGOS.map(([file, name]) => (
        <img key={file} src={`/pay/${file}.svg`} alt={name} />
      ))}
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
        <MailLink className="cta ghost privacy-mail">
          <Mail size={16} /> {SUPPORT_EMAIL}
        </MailLink>
      </div>
    </div>
  );
}
