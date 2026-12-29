// Заявки туристов: список (новые / предстоящие / все) → карточка заявки:
// подтвердить с гидом, временем встречи и комментарием, отклонить с причиной, «тур состоялся», чат.
// Переходы статуса проверяет база (booking_guard), здесь — только удобство.
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, MessageCircle, Phone } from "lucide-react";
import { useSettings } from "../settings-context";
import { Segmented } from "../Segmented";
import { ChatScreen } from "../booking/ChatScreen";
import { chatBooking } from "../booking/chat-booking";
import { subscribeEvents } from "../booking/booking-api";
import { Field, StatusBadge } from "./ui";
import { fetchAgencyBookings, fetchGuides, fetchUnreadByBooking, updateBooking } from "./agency-api";
import { contactHref, hoursLeft, matchBooking, timeOsh, todayOsh } from "./booking-helpers";
import { useWide } from "./useWide";

export function BookingsTab({ agency, onUnread }) {
  const { t, money, plural, fmtDate } = useSettings();
  const [list, setList] = useState(null);
  const [unread, setUnread] = useState({});
  const [filter, setFilter] = useState("new");
  const [query, setQuery] = useState("");
  const wide = useWide(); // компьютер: список, заявка и чат рядом
  const [error, setError] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [tick, setTick] = useState(0); // новое событие → перечитать

  useEffect(() => {
    let off = false;
    Promise.all([fetchAgencyBookings(agency.id), fetchUnreadByBooking(agency.id).catch(() => ({}))])
      .then(([d, u]) => {
        if (off) return;
        setList(d);
        setUnread(u);
        setError(false);
      })
      .catch((err) => {
        console.warn(err);
        if (!off) setError(true);
      });
    return () => {
      off = true;
    };
  }, [agency.id, tick, openId]);

  // новая заявка, отмена или сообщение — сразу, без перезагрузки
  useEffect(() => subscribeEvents(`agency-${agency.id}`, () => setTick((x) => x + 1)), [agency.id]);

  // чат открытой заявки на компьютере перед глазами — её сообщения уже не «непрочитанные»
  const unreadOf = (id) => (wide && id === openId ? 0 : unread[id] || 0);
  const totalUnread = Object.keys(unread).reduce((sum, id) => sum + unreadOf(id), 0);
  const pendingCount = (list || []).filter((b) => b.status === "pending").length;
  useEffect(() => {
    onUnread?.(pendingCount + totalUnread);
  }, [pendingCount, totalUnread, onUnread]);

  const today = todayOsh();
  const shown = useMemo(() => {
    const all = (list || []).filter((b) => !wide || matchBooking(b, query)); // поиск есть только на компьютере
    if (filter === "new") return all.filter((b) => b.status === "pending");
    if (filter === "soon") return all.filter((b) => b.status === "confirmed" && b.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    return all;
  }, [list, filter, today, query, wide]);

  const open = list?.find((b) => b.id === openId);
  const onChanged = (row) => setList((l) => l.map((x) => (x.id === row.id ? { ...x, ...row } : x)));
  // первую заявку открываем сразу и закрепляем: придёт новая — открытая не подменится под руками
  if (wide && !open && shown[0]) setOpenId(shown[0].id);

  if (open && !wide) {
    return (
      <BookingDetail
        agency={agency}
        booking={open}
        onBack={() => setOpenId(null)}
        onChanged={onChanged}
      />
    );
  }

  const listView = (
    <>
      <Segmented
        label={t("ag.tab.bookings")}
        value={filter}
        onChange={(v) => {
          setFilter(v);
          setOpenId(null);
        }}
        options={[
          { value: "new", label: pendingCount ? `${t("ag.bk.new")} · ${pendingCount}` : t("ag.bk.new") },
          { value: "soon", label: t("ag.bk.soon") },
          { value: "all", label: t("ag.bk.all") },
        ]}
      />
      {wide && (
        <input className="ag-input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("ag.bk.search")} aria-label={t("ag.bk.search")} />
      )}
      {error && <div className="form-error">{t("ag.loadError")}</div>}
      {list === null && !error && <div className="ag-empty">{t("ag.loading")}</div>}
      {list && shown.length === 0 && (
        <div className="card ag-empty">{t(wide && query.trim() ? "ag.bk.notFound" : filter === "new" && list.length > 0 ? "ag.bk.emptyNew" : filter === "soon" ? "ag.bk.emptySoon" : "ag.bk.empty")}</div>
      )}
      {shown.map((b) => (
        <button key={b.id} className="card ag-item no-thumb ag-bk-row" aria-current={wide && b.id === openId ? "true" : undefined} onClick={() => setOpenId(b.id)}>
          <span className="grow">
            <span className="row between gap-6">
              <span className="t-md b">{b.tour?.title || b.tour_id}</span>
              <span className="row gap-6">
                {b.paid_at && <span className="ag-paid">{t("ag.bk.paid")}</span>}
                <StatusBadge kind="bk" status={b.status} />
              </span>
            </span>
            <span className="muted t-sm">
              {fmtDate(b.date)}
              {b.meet_at || b.start_time ? `, ${timeOsh(b.meet_at) || b.start_time}` : ""} · {plural("pl.guests", b.guests)} · {b.total_usd == null ? t("price.request") : money(Number(b.total_usd))}
            </span>
            <span className="row between">
              <span className="t-sm">{b.name}</span>
              {unreadOf(b.id) > 0 && (
                <span className="row gap-6 t-xs"><MessageCircle size={14} /> <span className="bk-badge">{unreadOf(b.id)}</span></span>
              )}
            </span>
            {wide && b.status === "pending" && <span className="ag-burn">{t("ag.bk.burn", { n: hoursLeft(b.created_at) })}</span>}
          </span>
        </button>
      ))}
    </>
  );
  if (!wide) return listView;
  return (
    <div className="ag-split">
      <section className="ag-col" aria-label={t("ag.tab.bookings")}>{listView}</section>
      <section className="ag-col">
        {open ? <BookingDetail key={open.id} agency={agency} booking={open} onChanged={onChanged} wide /> : list && <div className="ag-empty">{t("ag.bk.empty")}</div>}
      </section>
      <section className="ag-chat">
        {open && <ChatScreen key={open.id} booking={chatBooking(open)} side="agency" agencyName={open.name} embedded />}
      </section>
    </div>
  );
}

function BookingDetail({ agency, booking: b, onBack, onChanged, wide }) {
  const { t, money, paidText, plural, fmtDate } = useSettings();
  const [guides, setGuides] = useState([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [f, setF] = useState(() => ({ guide_id: b.guide_id || "", time: timeOsh(b.meet_at) || b.start_time || "", note: b.agency_note || "" }));
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const href = contactHref(b.contact);
  const today = todayOsh();

  useEffect(() => {
    let off = false;
    fetchGuides(agency.id).then((d) => !off && setGuides(d.filter((g) => g.active || g.id === b.guide_id))).catch(() => {});
    return () => {
      off = true;
    };
  }, [agency.id, b.guide_id]);

  async function run(patch) {
    setBusy(true);
    setError(null);
    try {
      const row = await updateBooking(b.id, patch);
      onChanged(row);
      setDeclining(false);
    } catch (err) {
      console.warn(err);
      setError("ag.saveError");
    } finally {
      setBusy(false);
    }
  }

  const details = () => ({
    guide_id: f.guide_id || null,
    meet_at: f.time ? `${b.date}T${f.time}:00+06:00` : null,
    agency_note: f.note.trim() || null,
  });

  function confirm() {
    if (!f.time) return setError("ag.bk.timeRequired");
    run({ status: "confirmed", ...details() });
  }

  function decline() {
    if (reason.trim().length < 3) return setError("ag.bk.reasonRequired");
    run({ status: "declined", decline_reason: reason.trim() });
  }

  const editable = b.status === "pending" || b.status === "confirmed";

  return (
    <>
      {!wide && <button className="text-btn ag-back" onClick={onBack}><ChevronLeft size={16} /> {t("ag.bk.back")}</button>}

      <section className="card ag-panel">
        <div className="row between gap-6">
          <h2>{b.tour?.title || b.tour_id}</h2>
          <span className="row gap-6">
            {b.paid_at && <span className="ag-paid">{t("ag.bk.paidSum", { sum: paidText(b.paid_amount, b.paid_currency) })}</span>}
            <StatusBadge kind="bk" status={b.status} />
          </span>
        </div>
        <dl className="ag-kv">
          <dt>{t("ag.bk.date")}</dt><dd>{fmtDate(b.date)}{b.meet_at || b.start_time ? `, ${timeOsh(b.meet_at) || b.start_time}` : ""}</dd>
          <dt>{t("ag.bk.guests")}</dt><dd>{plural("pl.guests", b.guests)}</dd>
          <dt>{t("ag.bk.sum")}</dt><dd>{b.total_usd == null ? t("price.request") : money(Number(b.total_usd))}</dd>
          <dt>{t("ag.bk.tourist")}</dt><dd>{b.name}</dd>
          <dt>{t("ag.bk.contactLabel")}</dt><dd>{href ? <a className="route-link" href={href}>{b.contact}</a> : b.contact}</dd>
          <dt>{t("ag.bk.code")}</dt><dd><b>{b.code}</b>{b.lang ? ` · ${b.lang.toUpperCase()}` : ""}</dd>
          {b.decline_reason && (<><dt>{t("ag.bk.reason")}</dt><dd>{b.decline_reason}</dd></>)}
        </dl>
        {href && <a className="pill ag-file-btn" href={href}><Phone size={14} /> {t("ag.bk.contact")}</a>}
      </section>

      {editable && !declining && (
        <section className="card ag-panel">
          <h2>{t(b.status === "pending" ? "ag.bk.confirmTitle" : "ag.bk.detailsTitle")}</h2>
          <p className="ag-hint">{t("ag.bk.detailsHint")}</p>
          <Field label={t("ag.bk.guide")} hint={guides.length === 0 ? t("ag.bk.noGuides") : null}>
            <select className="ag-select" value={f.guide_id} onChange={(e) => setF((x) => ({ ...x, guide_id: e.target.value }))}>
              <option value="">{t("ag.bk.noGuide")}</option>
              {guides.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Field>
          <Field label={t("ag.bk.meetTime")} hint={t("ag.bk.meetTimeHint")} required>
            <input className="ag-input" type="time" value={f.time} onChange={(e) => setF((x) => ({ ...x, time: e.target.value }))} />
          </Field>
          <Field label={t("ag.bk.note")} hint={t("ag.bk.noteHint")}>
            <textarea className="ag-textarea" rows={3} maxLength={1000} value={f.note} onChange={(e) => setF((x) => ({ ...x, note: e.target.value }))} />
          </Field>
          {error && <div className="form-error">{t(error)}</div>}
          <div className="ag-actions ag-actions-flat">
            {b.status === "pending" ? (
              <>
                <button className="pill on" disabled={busy} onClick={confirm}>{t("ag.bk.confirm")}</button>
                <button className="pill" disabled={busy} onClick={() => { setDeclining(true); setError(null); }}>{t("ag.bk.decline")}</button>
              </>
            ) : (
              <>
                <button className="pill on" disabled={busy} onClick={() => (f.time ? run(details()) : setError("ag.bk.timeRequired"))}>{t("ag.bk.saveDetails")}</button>
                {b.date <= today && <button className="pill" disabled={busy} onClick={() => run({ status: "done" })}>{t("ag.bk.markDone")}</button>}
              </>
            )}
          </div>
        </section>
      )}

      {declining && (
        <section className="card ag-panel">
          <h2>{t("ag.bk.declineTitle")}</h2>
          <Field label={t("ag.bk.reason")} hint={t("ag.bk.reasonHint")} required>
            <textarea className="ag-textarea" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          {error && <div className="form-error">{t(error)}</div>}
          <div className="ag-actions ag-actions-flat">
            <button className="pill on" disabled={busy} onClick={decline}>{t("ag.bk.decline")}</button>
            <button className="pill" disabled={busy} onClick={() => setDeclining(false)}>{t("common.cancel")}</button>
          </div>
        </section>
      )}

      {!wide && (
        <section className="card ag-panel">
          <h2>{t("chat.title")}</h2>
          <button className="cta" onClick={() => setChatOpen(true)}><MessageCircle size={18} /> {t("chat.title")}</button>
        </section>
      )}
      {chatOpen && <ChatScreen booking={chatBooking(b)} side="agency" agencyName={b.name} onBack={() => setChatOpen(false)} />}
    </>
  );
}
