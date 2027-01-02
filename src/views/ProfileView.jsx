import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { Building2, Check, Pencil, UserRound, CreditCard, FileText, ChevronLeft, ChevronRight, DollarSign, Globe, HelpCircle, LogOut, MessageSquare, Moon, Search, Share2, ShieldCheck, Trash2 } from "lucide-react";
import { deleteMyAccount, fetchAccountRoles, paymentsOn } from "../api";
import { CURRENCIES, LANGUAGES, currencySymbol, displayName } from "../i18n";
import { dayKey } from "../guided-route";
import { useSettings } from "../settings-context";
import { ErrorBoundary } from "../Status.jsx";
import { splitTrips, toursDone } from "../profile-card";
import { ProfileCard } from "../ProfileCard.jsx";
import { shareCard } from "../share-card";
import { Toast } from "../Toast";
import { Segmented } from "../Segmented";
import { LinkScreen, LoginMethods } from "../AccountMethods.jsx";
import { prettyPhone } from "../phone";
import { useAuth } from "../auth-context";
import { MailLink } from "../MailLink.jsx";
import { SUPPORT_EMAIL } from "../privacy-text";
import { OfflineMapRow } from "../OfflineMapRow.jsx";
import { NotifsRow } from "../NotifsRow.jsx";
import { EventsBell } from "../booking/EventsBell.jsx";
import { SPRING, SCREEN_IN, STAGGER, RISE, TAP } from "../components/shared";
import { ProfileEdit } from "./ProfileEdit.jsx";

// вместе со списком мест карты — в первый файл не кладём (как SavedView в App.jsx)
const SavedPanel = lazy(() => import("./SavedView.jsx").then((m) => ({ default: m.SavedPanel })));

// вкладка профиля появляется снизу, коротко
const TAB_IN = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.22 } };

// 4. ПРОФИЛЬ: НАСТРОЙКИ, ЯЗЫК, ВАЛЮТА, ПОДДЕРЖКА
export function PickerScreen({ title, items, activeCode, onSelect, onBack }) {
  const { t } = useSettings();
  const [q, setQ] = useState("");
  const filtered = items.filter((it) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return `${it.label} ${it.sub || ""} ${it.code}`.toLowerCase().includes(s);
  });

  return (
    <motion.div className="gyg-scroll screen" {...SCREEN_IN}>
      <div className="screen-head">
        <button className="icon-btn" onClick={onBack} aria-label={t("common.back")}>
          <ChevronLeft size={20} />
        </button>
        <b>{title}</b>
      </div>
      <div className="screen-body">
        <div className="search mb-12">
          <Search size={18} color="var(--muted-2)" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("common.search")} />
        </div>
        <div className="card">
          {filtered.map((it) => (
            <button key={it.code} className="list-row" aria-pressed={activeCode === it.code} onClick={() => onSelect(it.code)}>
              <span>
                <span className="list-row-title">{it.label}</span>
                {it.sub && it.sub !== it.label && <span className="list-row-sub">{it.sub}</span>}
              </span>
              <span className="row gap-10 muted">
                {it.symbol && it.symbol !== it.code && <span>{it.symbol}</span>}
                <b>{it.code.toUpperCase()}</b>
                {activeCode === it.code && (
                  <motion.span className="ico" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={SPRING}>
                    <Check size={18} color="var(--terracotta)" />
                  </motion.span>
                )}
              </span>
            </button>
          ))}
          {filtered.length === 0 && <div className="muted list-empty">{t("common.nothing")}</div>}
        </div>
      </div>
    </motion.div>
  );
}

export function ProfileView({ account, onSaveAccount, bookings, onOpenTicket, onOpenBooking, saved, onOpenSaved, onOpenSavedList, onOpenLogin, onGoToTours, onOpenAgency, onOpenAdmin, onOpenPrivacy, onOpenTerms, onOpenPayment, onOpenReviews }) {
  const {
    t,
    loc,
    fmtDate,
    fmtRate,
    ratesDate,
    plural,
    lang,
    setLang,
    currency,
    setCurrency,
    theme,
    setTheme,
    fmtWhen,
  } = useSettings();
  const [screen, setScreen] = useState(null); // null | "edit" | "edit-name" | "lang" | "currency" | "link-email" | "link-phone" | "link-password"
  // удаление аккаунта: первый тап — спросить, второй — удалить
  const [del, setDel] = useState({ ask: false, busy: false, err: null });
  const [deletedToast, setDeletedToast] = useState(false);
  const hideDeleted = useCallback(() => setDeletedToast(false), []);
  const [picked, setTab] = useState(null); // "trips" | "saved" | "settings"
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState(null); // ключ подсказки после «поделиться»
  const hideShareNote = useCallback(() => setShareNote(null), []);

  const { enabled: authOn, user: authUser, signOut } = useAuth();
  // своё агентство и права админа — чтобы показать нужные входы
  const [roles, setRoles] = useState({ agency: null, admin: false, for: null });
  useEffect(() => {
    if (!authUser) return;
    let off = false;
    fetchAccountRoles(authUser.id)
      .then((r) => !off && setRoles({ ...r, for: authUser.id }))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [authUser]);
  const myRoles = authUser && roles.for === authUser.id ? roles : { agency: null, admin: false };
  const currentLang = LANGUAGES.find((l) => l.code === lang);

  const today = dayKey(new Date());
  const { upcoming, history } = splitTrips(bookings, today);
  const tours = toursDone(bookings, today);
  const card = {
    name: authUser ? account?.name || t("login.account") : t("profile.guest"),
    since: authUser?.created_at ? t("pc.since", { y: new Date(authUser.created_at).getFullYear() }) : "",
    photo: (authUser && account?.avatar) || null,
    stats: [[tours, plural("pc.tours", tours)]],
  };
  // гостю без поездок сразу нужное в дороге: язык, валюта, карта без сети
  const tab = picked ?? (authUser || bookings.length > 0 ? "trips" : "settings");
  const share = async () => {
    if (!account?.name) return setScreen("edit-name"); // карточка без имени никому не нужна
    setSharing(true);
    try {
      if (await shareCard(card)) setShareNote("pc.saved");
    } catch {
      setShareNote("pc.error");
    }
    setSharing(false);
  };
  const boughtAt = (iso) =>
    fmtWhen(new Date(iso), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const bookingRow = (b) => {
    const exp = loc(b.exp);
    const status = b.status || "pending";
    return (
      <motion.button key={b.code} layout className="booking-row" whileTap={TAP} onClick={() => onOpenTicket(b)}>
        <img src={exp.image?.replace("/960px-", "/250px-")} alt="" loading="lazy" decoding="async" />
        <span className="grow">
          <span className="booking-row-title">{exp.title}</span>
          <span className="muted t-xs">
            {fmtDate(b.date)} · {plural("pl.guests", b.guests)} · {b.code}
          </span>
          <span className={`trip-status is-${status}`}>{t(`trip.status.${status}`)}</span>
        </span>
        <ChevronRight size={16} color="var(--muted-2)" />
      </motion.button>
    );
  };

  if (screen?.startsWith("edit") && authUser) {
    return <ProfileEdit focusName={screen === "edit-name"} account={account} onSave={onSaveAccount} onBack={() => setScreen(null)} />;
  }

  if (screen?.startsWith("link-") && authUser) {
    return <LinkScreen mode={screen.slice(5)} onBack={() => setScreen(null)} />;
  }

  if (screen === "lang") {
    return (
      <PickerScreen
        title={t("profile.language")}
        items={LANGUAGES.map((l) => ({ code: l.code, label: l.native, sub: displayName("language", l.code, lang) }))}
        activeCode={lang}
        onSelect={(code) => {
          setLang(code);
          setScreen(null);
        }}
        onBack={() => setScreen(null)}
      />
    );
  }

  if (screen === "currency") {
    return (
      <PickerScreen
        title={t("profile.currency")}
        items={CURRENCIES.map((c) => ({
          code: c.code,
          label: displayName("currency", c.code, lang),
          // курс за 1 USD прямо в списке (живой, если успел загрузиться)
          sub: c.code === "USD" ? undefined : `1 USD = ${fmtRate(c.code)}`,
          symbol: currencySymbol(c.code, lang),
        }))}
        activeCode={currency}
        onSelect={(code) => {
          setCurrency(code);
          setScreen(null);
        }}
        onBack={() => setScreen(null)}
      />
    );
  }

  return (
    <motion.div className="gyg-scroll profile" variants={STAGGER} initial="hidden" animate="show">
      <div className="row between">
        <h1 className="page-title">{t("profile.title")}</h1>
        <EventsBell onOpen={onOpenBooking} />
      </div>

      {/* большая карточка — когда есть что показать: после первой поездки */}
      {tours > 0 && (
        <motion.div className="mb-12" variants={RISE}>
          <ProfileCard card={card} onEdit={authUser ? (what) => setScreen(what === "name" ? "edit-name" : "edit") : undefined} />
          {authUser && (
            <div className="profile-acts">
              <motion.button className="cta" whileTap={TAP} onClick={share} disabled={sharing} aria-busy={sharing}>
                <Share2 size={18} /> {t("map.poi.share")}
              </motion.button>
            </div>
          )}
        </motion.div>
      )}
      {tours === 0 && authUser && (
        <motion.button className="card panel profile-me" variants={RISE} onClick={() => setScreen("edit")} aria-label={t("profile.edit")}>
          <span className="avatar">{account?.avatar ? <img src={account.avatar} alt="" /> : card.name.trim().charAt(0).toUpperCase()}</span>
          <span className="grow">
            <b className="t-md">{card.name}</b>
            <span className="muted t-xs">{t("pc.hint")}</span>
          </span>
          <Pencil size={16} color="var(--muted-2)" />
        </motion.button>
      )}
      {!authUser && (
        <motion.div className="card panel" variants={RISE}>
          <div className="profile-me">
            <span className="avatar"><UserRound size={22} /></span>
            <span className="grow">
              <b className="t-md">{t("profile.guestTitle")}</b>
              <span className="muted t-xs">{t("profile.guestText")}</span>
            </span>
          </div>
          <motion.button className="cta mt-12" whileTap={TAP} onClick={onOpenLogin} disabled={!authOn}>
            {t(authOn ? "login.cta" : "profile.soon")}
          </motion.button>
        </motion.div>
      )}

      <motion.div className="mb-12" variants={RISE}>
        <Segmented
          label={t("profile.title")}
          value={tab}
          onChange={setTab}
          options={[
            { value: "trips", label: t("profile.trips") },
            { value: "saved", label: t("saved.title") },
            { value: "settings", label: t("profile.settings") },
          ]}
        />
      </motion.div>

      {tab === "trips" && (
        <motion.div key="trips" {...TAB_IN}>
          <div className="card panel">
            {upcoming.length === 0 ? (
              <div className="empty-cta">
                <div className="muted">{t("profile.noTickets")}</div>
                <button className="cta cta-sm" onClick={onGoToTours}>{t("profile.seeTours")}</button>
              </div>
            ) : (
              <div className="stack-8">{upcoming.map((b) => bookingRow(b))}</div>
            )}
          </div>
          {history.length > 0 && (
            <div className="card panel">
              <div className="panel-head">
                <b>{t("profile.history", { n: history.length })}</b>
              </div>
              <div className="stack-8">
                {history.map((b) => (
                  <div key={b.code}>
                    {b.createdAt && (
                      <div className="wave-divider">
                        <span>{t("profile.boughtAt", { time: boughtAt(b.createdAt) })}</span>
                      </div>
                    )}
                    {bookingRow(b)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}

      {tab === "saved" && (
        <motion.div key="saved" className="card panel" {...TAB_IN}>
          <ErrorBoundary autoReload="profile">
            <Suspense fallback={null}>
              <SavedPanel saved={saved} onOpen={onOpenSaved} onOpenList={onOpenSavedList} />
            </Suspense>
          </ErrorBoundary>
        </motion.div>
      )}

      {tab === "settings" && (
        <motion.div key="settings" {...TAB_IN}>
          {authUser && (
            <div className="card panel">
              <div className="muted t-xs login-email">{authUser.email || prettyPhone(authUser.phone)}</div>
              <button className="row-btn" onClick={onOpenReviews}>
                <span className="row">
                  <MessageSquare size={16} color="var(--terracotta)" />
                  <span>{t("rev.mine")}</span>
                </span>
                <ChevronRight size={16} color="var(--muted-2)" />
              </button>
              <button className="row-btn row-btn-divided" onClick={signOut}>
                <span className="row">
                  <LogOut size={16} color="var(--terracotta)" />
                  <span>{t("login.out")}</span>
                </span>
                <ChevronRight size={16} color="var(--muted-2)" />
              </button>
            </div>
          )}

          {/* все настройки — одной карточкой: строки через разделитель, порядок — от нужного в дороге к оформлению */}
          <div className="card panel settings-card">
            <button className="row-btn" onClick={() => setScreen("lang")}>
              <span className="row">
                <Globe size={16} color="var(--terracotta)" />
                <span>{t("profile.language")}</span>
              </span>
              <span className="row gap-6 muted">
                {currentLang?.native || lang}
                <ChevronRight size={16} color="var(--muted-2)" />
              </span>
            </button>
            <div className="settings-item">
              <button className="row-btn" onClick={() => setScreen("currency")}>
                <span className="row">
                  <DollarSign size={16} color="var(--terracotta)" />
                  <span>{t("profile.currency")}</span>
                </span>
                <span className="row gap-6 muted">
                  {currencySymbol(currency, lang)} {currency}
                  <ChevronRight size={16} color="var(--muted-2)" />
                </span>
              </button>
              {currency !== "USD" && (
                <div className="muted t-xs settings-note">
                  {ratesDate
                    ? t("profile.ratesLive", { rate: fmtRate(currency), date: fmtDate(ratesDate) })
                    : t("profile.ratesNote")}
                </div>
              )}
            </div>
            <div className="settings-item">
              <OfflineMapRow />
            </div>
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
              {theme === "system" && <div className="muted t-xs mt-8">{t("theme.systemNote")}</div>}
            </div>
          </div>

          <div className="card panel">
            <MailLink className="row-btn">
              <span className="row">
                <HelpCircle size={16} color="var(--terracotta)" />
                <span className="grow">
                  <span>{t("profile.help")}</span>
                  <span className="muted t-xs">{SUPPORT_EMAIL}</span>
                </span>
              </span>
              <ChevronRight size={16} color="var(--muted-2)" />
            </MailLink>
            <button className="row-btn row-btn-divided" onClick={onOpenPrivacy}>
              <span className="row">
                <ShieldCheck size={16} color="var(--terracotta)" />
                <span>{t("profile.privacy")}</span>
              </span>
              <ChevronRight size={16} color="var(--muted-2)" />
            </button>
            <button className="row-btn row-btn-divided" onClick={onOpenTerms}>
              <span className="row">
                <FileText size={16} color="var(--terracotta)" />
                <span>{t("profile.terms")}</span>
              </span>
              <ChevronRight size={16} color="var(--muted-2)" />
            </button>
            {/* страница оплаты картой — только когда оплата подключена (данные ИП появятся вместе с ней) */}
            {paymentsOn && (
              <button className="row-btn row-btn-divided" onClick={onOpenPayment}>
                <span className="row">
                  <CreditCard size={16} color="var(--terracotta)" />
                  <span>{t("profile.payment")}</span>
                </span>
                <ChevronRight size={16} color="var(--muted-2)" />
              </button>
            )}
          </div>

          {authUser && <LoginMethods onOpen={(mode) => setScreen(`link-${mode}`)} />}

          {/* для партнёров: кабинет агентства внизу профиля; модерация видна только админам (права всё равно проверяет база) */}
          <div className="card panel">
            <button className="row-btn" onClick={onOpenAgency}>
              <span className="row">
                <Building2 size={16} color="var(--terracotta)" />
                <span className="grow">
                  <span>{myRoles.agency ? myRoles.agency.name : t("profile.agencyTitle")}</span>
                  <span className="muted t-xs">
                    {myRoles.agency ? t(`profile.agency.${myRoles.agency.status}`) : t("profile.agencyText")}
                  </span>
                </span>
              </span>
              <ChevronRight size={16} color="var(--muted-2)" />
            </button>
            {myRoles.admin && (
              <button className="row-btn row-btn-divided" onClick={onOpenAdmin}>
                <span className="row">
                  <ShieldCheck size={16} color="var(--terracotta)" />
                  <span className="grow">
                    <span>{t("profile.adminTitle")}</span>
                    <span className="muted t-xs">{t("profile.adminText")}</span>
                  </span>
                </span>
                <ChevronRight size={16} color="var(--muted-2)" />
              </button>
            )}
          </div>

          {authUser && (
            <div className="card panel">
              <button
                className="row-btn delete-row"
                disabled={del.busy}
                onClick={() => {
                  if (!del.ask) return setDel({ ask: true, busy: false, err: null });
                  setDel({ ask: true, busy: true, err: null });
                  deleteMyAccount()
                    .then(() => {
                      setDel({ ask: false, busy: false, err: null });
                      setDeletedToast(true);
                      return signOut();
                    })
                    .catch((e) => {
                      const code = String(e?.message || "");
                      const err = /agency_owner/.test(code) ? "agency" : /paid_booking/.test(code) ? "paid" : /admin/.test(code) ? "admin" : "other";
                      setDel({ ask: false, busy: false, err });
                    });
                }}
              >
                <span className="row">
                  <Trash2 size={16} color="var(--danger)" />
                  <span className="grow">
                    <span>{t(del.ask ? "profile.deleteConfirm" : "profile.delete")}</span>
                    <span className="muted t-xs">
                      {del.err ? t(`profile.deleteErr.${del.err}`) : t(del.ask ? "profile.deleteWarn" : "profile.deleteText")}
                    </span>
                  </span>
                </span>
              </button>
              {del.ask && !del.busy && (
                <button className="row-btn row-btn-divided" onClick={() => setDel({ ask: false, busy: false, err: null })}>
                  <span>{t("common.cancel")}</span>
                </button>
              )}
            </div>
          )}
        </motion.div>
      )}

      <Toast show={deletedToast} onHide={hideDeleted}>
        {t("profile.deleted")}
      </Toast>
      <Toast show={Boolean(shareNote)} onHide={hideShareNote}>
        {shareNote && t(shareNote)}
      </Toast>
    </motion.div>
  );
}
