// Заявки туристов: список (новые / идут сейчас / предстоящие / все) → карточка заявки:
// подтвердить с гидом, временем встречи и комментарием, отклонить с причиной, «тур состоялся», чат.
// Переходы статуса проверяет база (booking_guard), здесь — только удобство.
import { Fragment, useEffect, useMemo, useState } from "react";
import { ChevronLeft, MessageCircle, Phone } from "lucide-react";
import { useSettings } from "../settings-context";
import { Segmented } from "../Segmented";
import { ChatScreen } from "../booking/ChatScreen";
import { chatBooking } from "../booking/chat-booking";
import { subscribeEvents } from "../booking/booking-api";
import { Field, StatusBadge } from "./ui";
import { fetchAgencyBookings, fetchGuides, fetchUnreadByBooking, updateBooking } from "./agency-api";
import { byDay, emptyKey, filterBookings, tripSeats, waitOf } from "./booking-filter";
import { contactHref, errorKey, guideOptions, timeOsh, todayOsh } from "./booking-helpers";
import { useBookingGuides } from "./useBookingGuides";

export function BookingsTab({ agency, onUnread, onGuides }) {
  const { t, money, plural, fmtDate } = useSettings();
  const [list, setList] = useState(null);
  const [unread, setUnread] = useState({});
  const [filter, setFilter] = useState("new");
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

  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0);
  const pendingCount = (list || []).filter((b) => b.status === "pending").length;
  useEffect(() => {
    onUnread?.(pendingCount + totalUnread);
  }, [pendingCount, totalUnread, onUnread]);

  const today = todayOsh();
  const shown = useMemo(() => filterBookings(list || [], filter, today), [list, filter, today]);

  const open = list?.find((b) => b.id === openId);
  if (open) {
    return (
      <BookingDetail
        agency={agency}
        booking={open}
        onBack={() => setOpenId(null)}
        onStale={() => setTick((x) => x + 1)}
        onGuides={onGuides}
        onChanged={(row) => setList((l) => l.map((x) => (x.id === row.id ? { ...x, ...row } : x)))}
      />
    );
  }

  return (
    <>
      <Segmented
        label={t("ag.tab.bookings")}
        value={filter}
        onChange={setFilter}
        options={[
          { value: "new", label: pendingCount ? `${t("ag.bk.new")} · ${pendingCount}` : t("ag.bk.new") },
          { value: "now", label: t("ag.bk.now") },
          { value: "soon", label: t("ag.bk.soon") },
          { value: "all", label: t("ag.bk.all") },
        ]}
      />
      {error && <div className="form-error">{t("ag.loadError")}</div>}
      {list === null && !error && <div className="ag-empty">{t("ag.loading")}</div>}
      {list && shown.length === 0 && (
        <div className="card ag-empty">{t(emptyKey(filter, list.length))}</div>
      )}
      {(filter === "soon" ? byDay(shown) : [{ date: "", items: shown }]).map((day) => (
        <Fragment key={day.date}>
          {day.date && <h2 className="ag-day">{fmtDate(day.date)} <span className="muted">· {plural("pl.guests", day.guests)}</span></h2>}
          {day.items.map((b) => {
            const seats = ["pending", "confirmed"].includes(b.status) && tripSeats(list, b);
            const wait = waitOf(b);
            return (
              <button key={b.id} className="card ag-item no-thumb ag-bk-row" onClick={() => setOpenId(b.id)}>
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
                    {unread[b.id] > 0 && (
                      <span className="row gap-6 t-xs"><MessageCircle size={14} /> <span className="bk-badge">{unread[b.id]}</span></span>
                    )}
                  </span>
                  {seats && <span className="muted t-sm">{t("ag.bk.seats", seats)}</span>}
                  {wait && <span className="ag-reason">{t("ag.bk.wait", wait)}</span>}
                </span>
              </button>
            );
          })}
        </Fragment>
      ))}
    </>
  );
}

function BookingDetail({ agency, booking: b, onBack, onChanged, onStale, onGuides }) {
  const { t, money, paidText, plural, fmtDate } = useSettings();
  const [guides, setGuides] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [f, setF] = useState(() => ({ guide_id: b.guide_id || "", time: timeOsh(b.meet_at) || b.start_time || "", note: b.agency_note || "" }));
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const href = contactHref(b.contact);
  const today = todayOsh();
  const slots = useBookingGuides(b, f.time);

  useEffect(() => {
    let off = false;
    fetchGuides(agency.id).then((d) => !off && setGuides(d.filter((g) => g.active || g.id === b.guide_id))).catch(() => !off && b.agency_id && setError("ag.loadError"));
    return () => {
      off = true;
    };
  }, [agency.id, b.agency_id, b.guide_id]);

  async function run(patch) {
    setBusy(true);
    setError(null);
    try {
      const row = await updateBooking(b, patch);
      onChanged(row);
      setDeclining(false);
    } catch (err) {
      console.warn(err);
      const key = errorKey(err);
      setError(key);
      if (key === "ag.bk.changed") onStale();
    } finally {
      setBusy(false);
    }
  }

  const details = () => ({
    guide_id: f.guide_id || null,
    meet_at: f.time ? `${b.date}T${f.time}:00+06:00` : null,
    agency_note: f.note.trim() || null,
  });

  // у туров без кабинета гидов нет; у подтверждённой без гида (удалён) — не требуем
  const needsGuide = !!b.agency_id && (b.status === "pending" || !!b.guide_id);
  function withDetails(patch) {
    if (needsGuide && !f.guide_id) return setError("ag.bk.guideRequired");
    if (!f.time) return setError("ag.bk.timeRequired");
    run({ ...patch, ...details() });
  }

  function decline() {
    if (reason.trim().length < 3) return setError("ag.bk.reasonRequired");
    run({ status: "declined", decline_reason: reason.trim() });
  }

  const editable = b.status === "pending" || b.status === "confirmed";

  return (
    <>
      <button className="text-btn ag-back" onClick={onBack}><ChevronLeft size={16} /> {t("ag.bk.back")}</button>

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
          {b.agency_id && (
            <>
              <Field label={t("ag.bk.guide")} hint={guides?.length === 0 ? t("ag.bk.noGuides") : null} required={needsGuide}>
                <select className="ag-select" value={f.guide_id} onChange={(e) => setF((x) => ({ ...x, guide_id: e.target.value }))}>
                  <option value="">{t("ag.bk.noGuide")}</option>
                  {guides && guideOptions(guides, slots, b, { t, plural }).map((g) => <option key={g.value} value={g.value} disabled={g.off}>{g.label}</option>)}
                </select>
              </Field>
              {guides?.length === 0 && onGuides && <button className="pill ag-file-btn" onClick={onGuides}>{t("ag.tab.guides")}</button>}
            </>
          )}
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
                <button className="pill on" disabled={busy} onClick={() => withDetails({ status: "confirmed" })}>{t("ag.bk.confirm")}</button>
                <button className="pill" disabled={busy} onClick={() => { setDeclining(true); setError(null); }}>{t("ag.bk.decline")}</button>
              </>
            ) : (
              <>
                <button className="pill on" disabled={busy} onClick={() => withDetails({})}>{t("ag.bk.saveDetails")}</button>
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

      {!editable && error && <div className="form-error" role="alert">{t(error)}</div>}

      <section className="card ag-panel">
        <h2>{t("chat.title")}</h2>
        <button className="cta" onClick={() => setChatOpen(true)}><MessageCircle size={18} /> {t("chat.title")}</button>
      </section>
      {chatOpen && <ChatScreen booking={chatBooking(b)} side="agency" agencyName={b.name} onBack={() => setChatOpen(false)} />}
    </>
  );
}
