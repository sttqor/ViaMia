import { useState } from "react";
import { ChevronRight, FileText, Globe, HelpCircle, LogOut, Moon, Pencil, ShieldCheck, Trash2, User } from "lucide-react";
import { useAuth } from "../auth-context";
import { useSettings } from "../settings-context";
import { LANGUAGES, displayName } from "../i18n";
import { Segmented } from "../Segmented";
import { prettyPhone } from "../phone";
import { MailLink } from "../MailLink.jsx";
import { SUPPORT_EMAIL } from "../privacy-text";
import { LinkScreen, LoginMethods } from "../AccountMethods.jsx";
import { NotifsRow } from "../NotifsRow.jsx";
import { PrivacyScreen } from "../Privacy.jsx";
import { PickerScreen } from "../views/ProfileView.jsx";
import { deleteMyAccount } from "../api";
import { ProfileEdit } from "../views/ProfileEdit.jsx";

// Профиль владельца агентства в кабинете: те же куски, что у туриста (src/views/ProfileView.jsx),
// без броней, избранного и валют. Вложенные экраны — поверх кабинета (.ag-overlay).
export function ProfileTab({ agency, account, onSaveAccount, guide = false }) {
  const { t, lang, setLang, theme, setTheme } = useSettings();
  const { user, signOut } = useAuth();
  const [screen, setScreen] = useState(null); // null | "edit" | "lang" | "privacy" | "terms" | "agency-terms" | "link-*"
  const back = () => setScreen(null);

  if (screen) {
    let body = null;
    if (screen === "edit") body = <ProfileEdit account={account} onSave={onSaveAccount} onBack={back} />;
    else if (["privacy", "terms", "agency-terms"].includes(screen)) body = <PrivacyScreen kind={screen} onBack={back} />;
    else if (screen.startsWith("link-")) body = <LinkScreen mode={screen.slice(5)} onBack={back} />;
    else if (screen === "lang")
      body = (
        <PickerScreen
          title={t("profile.language")}
          items={LANGUAGES.map((l) => ({ code: l.code, label: l.native, sub: displayName("language", l.code, lang) }))}
          activeCode={lang}
          onSelect={(code) => {
            setLang(code);
            back();
          }}
          onBack={back}
        />
      );
    return <div className="ag-overlay">{body}</div>;
  }

  const currentLang = LANGUAGES.find((l) => l.code === lang);
  const avatar = account?.avatar;
  const row = (Icon, label, onClick, extra, divided = true) => (
    <button className={`row-btn ${divided ? "row-btn-divided" : ""}`} onClick={onClick}>
      <span className="row">
        <Icon size={16} color="var(--terracotta)" />
        <span>{label}</span>
      </span>
      <span className="row gap-6 muted">
        {extra}
        <ChevronRight size={16} color="var(--muted-2)" />
      </span>
    </button>
  );

  return (
    <>
      {/* кто владеет кабинетом: имя и фото — те же, что в профиле туриста */}
      <section className="card ag-panel">
        <button className="profile-head-btn" onClick={() => onSaveAccount && setScreen("edit")} aria-label={t("profile.edit")}>
          <span className="avatar">
            {avatar ? <img src={avatar} alt="" /> : <User size={22} color="var(--terracotta)" />}
          </span>
          <span className="grow">
            <span className="t-md b" style={{ display: "block" }}>{account?.name || t("login.account")}</span>
            <span className="muted t-xs" style={{ display: "block" }}>
              {user?.email || prettyPhone(user?.phone)} · {agency.name}
            </span>
          </span>
          {onSaveAccount && <Pencil size={16} color="var(--muted-2)" />}
        </button>
      </section>

      <LoginMethods onOpen={(mode) => setScreen(`link-${mode}`)} />

      <section className="card ag-panel">
        {row(Globe, t("profile.language"), () => setScreen("lang"), currentLang?.native || lang, false)}
        <div className="settings-item">
          <NotifsRow />
        </div>
        <div className="settings-item">
          <div className="row settings-label">
            <Moon size={16} color="var(--terracotta)" />
            <span>{t("profile.theme")}</span>
          </div>
          <Segmented
            label={t("profile.theme")}
            value={theme}
            onChange={setTheme}
            options={[
              { value: "light", label: t("theme.light") },
              { value: "dark", label: t("theme.dark") },
              { value: "system", label: t("theme.system") },
            ]}
          />
        </div>
      </section>

      <section className="card ag-panel">
        <MailLink className="row-btn">
          <span className="row">
            <HelpCircle size={16} color="var(--terracotta)" />
            <span className="grow">
              <span>{t("profile.help")}</span>
              <span className="muted t-xs" style={{ display: "block" }}>{SUPPORT_EMAIL}</span>
            </span>
          </span>
          <ChevronRight size={16} color="var(--muted-2)" />
        </MailLink>
        {row(ShieldCheck, t("profile.privacy"), () => setScreen("privacy"))}
        {row(FileText, t("profile.terms"), () => setScreen("terms"))}
        {row(FileText, t("ag.terms"), () => setScreen("agency-terms"))}
      </section>

      <section className="card ag-panel">
        <button className="row-btn" onClick={signOut}>
          <span className="row">
            <LogOut size={16} color="var(--terracotta)" />
            <span>{t("login.out")}</span>
          </span>
        </button>
        {guide ? (
          // гид удаляет свой аккаунт сам; карточка гида остаётся у агентства без привязки
          <button
            className="row-btn row-btn-divided"
            onClick={() => window.confirm(t("profile.deleteWarn")) && deleteMyAccount().then(signOut, (e) => window.alert(t(/paid_booking/.test(e?.message) ? "profile.deleteErr.paid" : "ag.saveError")))}
          >
            <span className="row">
              <Trash2 size={16} color="var(--terracotta)" />
              <span>{t("profile.delete")}</span>
            </span>
          </button>
        ) : (
        /* удаление аккаунта агентства запускается из приложения (правило apple 5.1.1(v)); данные стирает поддержка, чтобы не пропали заявки туристов */
        <MailLink className="row-btn row-btn-divided" subject={t("ag.deleteMailSubject", { name: agency.name })}>
          <span className="row">
            <Trash2 size={16} color="var(--terracotta)" />
            <span>{t("ag.deleteAccount")}</span>
          </span>
        </MailLink>
        )}
        {!guide && <p className="muted t-xs mt-8">{t("ag.deleteAccountNote")}</p>}
      </section>
    </>
  );
}
