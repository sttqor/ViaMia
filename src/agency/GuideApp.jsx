import { useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, LogOut, MapPin, MessageCircle, Phone } from "lucide-react";
import { useAuth } from "../auth-context";
import { useRoles } from "../roles-context";
import { useSettings } from "../settings-context";
import { Segmented } from "../Segmented";
import { ChatScreen } from "../booking/ChatScreen";
import { chatBooking } from "../booking/chat-booking";
import { EventsBell } from "../booking/EventsBell.jsx";
import { subscribeEvents } from "../booking/booking-api";
import { AgencyHeader, StatusBadge } from "./ui";
import { fetchGuideBookings } from "./agency-api";
import { contactHref, timeOsh, todayOsh } from "./booking-helpers";
import { ProfileTab } from "./ProfileTab";
import "./agency.css";

// Кабинет гида: агентство добавило гида с его почтой или телефоном, он вошёл — видит только свои туры
// (брони, где его назначили) и переписывается с туристом в чате брони. Права — 06-guide-accounts.sql.
export default function GuideApp({ account, onSaveAccount }) {
  const { t, plural, fmtDate } = useSettings();
  const { signOut } = useAuth();
  const { guide } = useRoles();
  const [tab, setTab] = useState("trips");
  const [list, setList] = useState(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const ids = guide?.ids?.join(",") || "";

  useEffect(() => {
    let off = false;
    const load = () =>
      fetchGuideBookings(ids ? ids.split(",") : [])
        .then((d) => !off && (setList(d), setError(false)))
        .catch(() => !off && setError(true));
    load();
    // назначили на тур или поменяли время (событие «assigned») — список обновится сам
    const unsub = subscribeEvents(`guide-${ids}`, load);
    return () => {
      off = true;
      unsub();
    };
  }, [ids]);

  const logout = (
    <button className="icon-btn" onClick={signOut} aria-label={t("login.out")}>
      <LogOut size={18} />
    </button>
  );
  // колокольчик: назначения и сообщения туристов; нажатие открывает бронь
  const right = (
    <span className="row gap-6">
      <EventsBell onOpen={(id) => setOpen(id)} />
      {logout}
    </span>
  );
  const header = <AgencyHeader title={guide?.name || t("gd.title")} sub={guide?.agencyName} right={right} />;

  if (open) {
    const b = list?.find((x) => x.id === open) || null;
    if (!b)
      return (
        <div className="ag-app">
          {header}
          <div className="ag-body">
            <button className="text-btn ag-back" onClick={() => setOpen(null)}><ChevronLeft size={16} /> {t("gd.back")}</button>
            {list || error ? <div className="ag-banner is-bad">{t("ag.loadError")}</div> : <div className="ag-empty">{t("ag.loading")}</div>}
          </div>
        </div>
      );
    const href = contactHref(b.contact);
    return (
      <div className="ag-app">
        {header}
        <div className="ag-body">
          <button className="text-btn ag-back" onClick={() => setOpen(null)}><ChevronLeft size={16} /> {t("gd.back")}</button>
          <section className="card ag-panel">
            <div className="row between gap-6">
              <h2>{b.tour?.title || b.tour_id}</h2>
              <StatusBadge kind="bk" status={b.status} />
            </div>
            <dl className="ag-kv">
              <dt>{t("ag.bk.date")}</dt><dd>{fmtDate(b.date)}{b.meet_at ? `, ${timeOsh(b.meet_at)}` : ""}</dd>
              <dt>{t("ag.bk.guests")}</dt><dd>{plural("pl.guests", b.guests)}</dd>
              {b.tour?.meeting && (<><dt>{t("gd.meeting")}</dt><dd>{b.tour.meeting}</dd></>)}
              <dt>{t("ag.bk.tourist")}</dt><dd>{b.name}</dd>
              <dt>{t("ag.bk.contactLabel")}</dt><dd>{href ? <a className="route-link" href={href}>{b.contact}</a> : b.contact}</dd>
              {b.agency_note && (<><dt>{t("gd.note")}</dt><dd>{b.agency_note}</dd></>)}
              <dt>{t("ag.bk.code")}</dt><dd><b>{b.code}</b>{b.lang ? ` · ${b.lang.toUpperCase()}` : ""}</dd>
            </dl>
            {href && <a className="pill ag-file-btn" href={href}><Phone size={14} /> {t("ag.bk.contact")}</a>}
          </section>
          <section className="card ag-panel">
            <h2>{t("chat.title")}</h2>
            <button className="cta" onClick={() => setChatOpen(true)}><MessageCircle size={18} /> {t("chat.title")}</button>
          </section>
          {chatOpen && <ChatScreen booking={chatBooking(b)} side="agency" agencyName={b.name} onBack={() => setChatOpen(false)} />}
        </div>
      </div>
    );
  }

  const today = todayOsh();
  const upcoming = (list || []).filter((b) => b.status === "confirmed" && b.date >= today);
  const past = (list || []).filter((b) => !(b.status === "confirmed" && b.date >= today)).reverse();
  const row = (b) => (
    <button key={b.id} className="card ag-panel gd-trip" onClick={() => setOpen(b.id)}>
      <span className="grow">
        <span className="t-md b" style={{ display: "block" }}>{b.tour?.title || b.tour_id}</span>
        <span className="row gap-6 muted t-sm">
          <CalendarDays size={14} /> {b.date === today ? t("booking.today") : fmtDate(b.date)}
          {b.meet_at ? ` · ${timeOsh(b.meet_at)}` : ""} · {plural("pl.guests", b.guests)}
        </span>
        <span className="muted t-sm">{b.name}</span>
      </span>
      <ChevronRight size={18} className="muted" />
    </button>
  );

  return (
    <div className="ag-app">
      {header}
      <div className="ag-tabs">
        <Segmented
          label={t("gd.title")}
          value={tab}
          onChange={setTab}
          options={[
            { value: "trips", label: t("gd.trips") },
            { value: "profile", label: t("ag.tab.profile") },
          ]}
        />
      </div>
      <div className="ag-body">
        {tab === "profile" ? (
          <ProfileTab agency={{ name: guide?.agencyName || "" }} account={account} onSaveAccount={onSaveAccount} guide />
        ) : (
          <>
            {error && <div className="ag-banner is-bad">{t("ag.loadError")}</div>}
            {list === null && !error && <div className="ag-empty">{t("ag.loading")}</div>}
            {list && list.length === 0 && (
              <div className="card ag-empty">
                <MapPin size={20} className="muted" />
                <p>{t("gd.empty")}</p>
              </div>
            )}
            {upcoming.length > 0 && <h2 className="org-h">{t("gd.upcoming")}</h2>}
            {upcoming.map(row)}
            {past.length > 0 && <h2 className="org-h">{t("gd.past")}</h2>}
            {past.map(row)}
          </>
        )}
      </div>
    </div>
  );
}
