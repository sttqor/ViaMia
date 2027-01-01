import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, ChevronLeft, Phone, User, Users } from "lucide-react";
import { makeCode, upcomingDates } from "../data";
import { weekdayShort } from "../i18n";
import { startTimes } from "../start-times";
import { paymentsOn } from "../api";
import { bookingErrorText, guestsMax, isDayFull, isStaleTour } from "../booking/booking-request";
import { dayNote, dayText, pickSlot, seatsAt, seatsOn } from "../booking/seats";
import { useSeats } from "../booking/useSeats";
import { track } from "../track";
import { useSettings } from "../settings-context";
import { SCREEN_IN, TAP, revealError } from "../components/shared";
import { DateRow } from "../booking/DateRow.jsx";
import { readContact, typeContact } from "../contact";
import { Reveal, StartTimes, Ticker } from "../components/ui.jsx";
import { useContent } from "../content-context";
import { useAuth } from "../auth-context";
import { LoginScreen } from "../Login.jsx";
import { useBackClose } from "../useBackClose.js";

// Бронь всего маршрута разом: каждый тур — своя заявка своему агентству (как одиночная бронь, Booking.jsx),
// общие только число гостей и контакт. Платят за каждый тур отдельно — в его билете после подтверждения.
export function BookAll({ items: opened, defaults, onBack, onBooked, onDone }) {
  const { byId, refresh } = useContent();
  const items = opened.map((x) => byId(x.id) || x); // список — как при открытии, цены — свежие
  const settings = useSettings();
  const { t, loc, money, plural, fmtDate, fmtDuration, lang } = settings;
  const dates = useMemo(() => upcomingDates(), []);
  const [picked, setPicked] = useState(() => new Set(items.map((x) => x.id)));
  const [seatsOf, reloadSeats] = useSeats(items);
  const [dateOf, setDateOf] = useState({}); // только выбранное человеком; остальное — первый свободный день тура
  const [timeOf, setTimeOf] = useState({});
  const slots = Object.fromEntries(items.map((x) => [x.id, pickSlot({ seats: seatsOf[x.id], dates, times: startTimes(x), date: dateOf[x.id], time: timeOf[x.id] })]));
  const [wanted, setGuests] = useState(2);
  const [name, setName] = useState(defaults?.name || "");
  const [contact, setContact] = useState(defaults?.contact || "");
  // один код на тур на всю форму: повтор после обрыва связи не создаст вторую заявку
  const [codes] = useState(() => Object.fromEntries(items.map((x) => [x.id, makeCode()])));
  const [sent, setSent] = useState(() => new Set());
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState([]); // [{ id, err }] — текст при показе, по свежим турам
  const [tried, setTried] = useState(false);
  const nameRef = useRef(null);
  const contactRef = useRef(null);
  const inFlight = useRef(false);
  useEffect(() => opened.forEach((x) => track("booking_start", x.id)), [opened]);

  const { enabled: authOn, user } = useAuth();
  const needLogin = authOn && !user;
  const [askLogin, setAskLogin] = useState(false);
  const closeLogin = useBackClose(askLogin && needLogin, () => setAskLogin(false));

  const chosen = items.filter((x) => picked.has(x.id) && !sent.has(x.id));
  // гости общие — помещаться должны в каждый выбранный тур; отправленные считаем тоже, иначе число скакнуло бы перед повтором
  const most = Math.min(guestsMax(items.filter((x) => picked.has(x.id))), ...chosen.map((x) => Math.max(1, slots[x.id].left)));
  const guests = Math.min(wanted, most);
  const known = chosen.filter((x) => x.price != null);
  const total = known.reduce((s, x) => s + x.price * guests, 0);
  const nameOk = name.trim().length >= 2;
  const contactOk = readContact(contact) !== null;
  const canSubmit = nameOk && contactOk && chosen.length > 0;
  const full = chosen.some((x) => slots[x.id].left <= 0);

  const toggle = (id) => setPicked((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const setAll = (key) => setDateOf(Object.fromEntries(items.map((x) => [x.id, key])));
  const dayLabel = (d, i) => (i === 0 ? t("booking.today") : i === 1 ? t("booking.tomorrow") : weekdayShort(d.date, lang));

  async function submit() {
    if (sending || inFlight.current) return;
    if (!canSubmit) {
      setTried(true);
      if (!nameOk) nameRef.current?.focus();
      else if (!contactOk) contactRef.current?.focus();
      return;
    }
    if (needLogin) return setAskLogin(true);
    inFlight.current = true;
    setSending(true);
    setFailed([]);
    const fails = [];
    // по одной: лимит заявок в базе и понятная ошибка про конкретный тур
    for (const raw of chosen) {
      try {
        await onBooked({
          exp: raw,
          date: slots[raw.id].date,
          startTime: slots[raw.id].time,
          guests,
          total: raw.price == null ? null : raw.price * guests,
          name: name.trim(),
          contact: readContact(contact),
          status: "pending",
          createdAt: new Date().toISOString(),
          code: codes[raw.id],
        });
        setSent((s) => new Set(s).add(raw.id));
      } catch (err) {
        console.warn("Заявка не отправилась", raw.id, err);
        fails.push({ id: raw.id, err });
      }
    }
    if (fails.some((x) => isStaleTour(x.err))) await refresh();
    if (fails.some((x) => isDayFull(x.err))) reloadSeats();
    inFlight.current = false;
    setSending(false);
    if (fails.length === 0) return onDone({ name: name.trim(), contact: readContact(contact) });
    setFailed(fails);
  }

  const failedText = () => {
    const tours = failed.map((x) => items.find((i) => i.id === x.id));
    const why = failed.map((x, i) => bookingErrorText(x.err, tours[i], { t, fmtDate, fmtDuration })).filter(Boolean);
    return [t("ba.failed", { list: tours.map((x) => loc(x).title).join(", ") }), ...new Set(why)].join(" ");
  };

  if (askLogin && needLogin) return <LoginScreen why="book" onBack={closeLogin} />;

  // общая дата закрыта, если в этот день не возьмёт хоть один из выбранных туров
  const dateRow = (value, onPick, label, tours) => (
    <DateRow dates={dates} value={value} onChange={onPick} dayLabel={dayLabel} label={label} noteOf={(key) => dayNote(Math.min(...tours.map((x) => seatsOn(seatsOf[x.id], key, startTimes(x)))), wanted, settings)} />
  );
  const days = new Set(Object.values(slots).map((x) => x.date));
  const allSame = days.size === 1 ? [...days][0] : null;

  return (
    <motion.div className="gyg-scroll screen" {...SCREEN_IN}>
      <div className="screen-head">
        <button className="icon-btn" onClick={onBack} aria-label={t("common.back")}><ChevronLeft size={20} /></button>
        <b>{t("ba.title")}</b>
      </div>
      <div className="screen-body">
        <b>{t("ba.whenAll")}</b>
        {dateRow(allSame, setAll, t("ba.whenAll"), chosen)}

        <b>{t("booking.guests")}</b>
        <div className="guests-box">
          <span className="row"><Users size={16} /> <Ticker value={plural("pl.guests", guests)} /></span>
          <div className="row">
            <button className="icon-btn" aria-label={t("booking.fewer")} disabled={guests <= 1} onClick={() => setGuests(guests - 1)}>−</button>
            <button className="icon-btn" aria-label={t("booking.more")} disabled={guests >= most} onClick={() => setGuests(guests + 1)}>+</button>
          </div>
        </div>

        <b>{t("ba.tours")}</b>
        <div className="stack-10 mb-16">
          {items.map((raw) => {
            const exp = loc(raw);
            const on = picked.has(raw.id);
            const done = sent.has(raw.id);
            const { date, time, left } = slots[raw.id];
            const leftText = dayText(left, guestsMax([raw]), settings);
            return (
              <div key={raw.id} className={`card ba-card ${on ? "" : "is-off"}`}>
                <div className="booking-summary ba-head">
                  <img src={exp.image} alt="" />
                  <div className="ba-info">
                    <div className="booking-summary-title">{exp.title}</div>
                    <div className="muted t-sm">
                      {exp.agencyName ? `${exp.agencyName} · ` : ""}
                      {raw.price == null ? t("price.request") : `${money(raw.price)} × ${guests}`}
                    </div>
                  </div>
                  {done ? (
                    <span className="trip-status is-confirmed">{t("ba.sent")}</span>
                  ) : (
                    <button
                      className={`ba-check ${on ? "on" : ""}`}
                      role="checkbox"
                      aria-checked={on}
                      aria-label={t("ba.include", { title: exp.title })}
                      onClick={() => toggle(raw.id)}
                    >
                      {on && <Check size={16} />}
                    </button>
                  )}
                </div>
                {on && !done && dateRow(date, (key) => setDateOf((d) => ({ ...d, [raw.id]: key })), `${t("booking.when")}: ${exp.title}`, [raw])}
                {on && !done && leftText && <div className={`form-hint ${left > 0 ? "" : "is-error"}`} role="status">{leftText}</div>}
                {on && !done && startTimes(raw).length > 1 && <StartTimes times={startTimes(raw)} value={time} onChange={(x) => setTimeOf((m) => ({ ...m, [raw.id]: x }))} full={(x) => seatsAt(seatsOf[raw.id], date, x) <= 0} />}
              </div>
            );
          })}
        </div>

        <div className="row between mb-16">
          <span className="muted">{t("ba.total")}</span>
          <span className="ba-total">
            <b className="t-lg"><Ticker value={money(total)} /></b>
            {known.length < chosen.length && <span className="muted t-xs">{t("ba.plusRequest")}</span>}
          </span>
        </div>

        <b>{t("booking.contacts")}</b>
        <div className="stack-10 form-fields">
          <div className={`search ${tried && !nameOk ? "is-invalid" : ""}`}>
            <User size={18} color="var(--muted-2)" />
            <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("booking.name")} aria-label={t("booking.name")} autoComplete="name" maxLength={80} aria-invalid={tried && !nameOk} />
          </div>
          <div className={`search ${tried && !contactOk ? "is-invalid" : ""}`}>
            <Phone size={18} color="var(--muted-2)" />
            <input ref={contactRef} value={contact} onChange={(e) => setContact(typeContact(e.target.value))} placeholder={t("booking.contact")} aria-label={t("booking.contact")} autoComplete="tel" maxLength={120} aria-invalid={tried && !contactOk} />
          </div>
        </div>
        <div className="muted mb-16">{t(paymentsOn ? "ba.notePay" : "ba.note")}</div>

        <Reveal show={failed.length > 0}>
          <div ref={revealError} className="form-error" role="alert">{failedText()}</div>
        </Reveal>
        <Reveal show={!canSubmit}>
          <div className={`form-hint ${tried ? "is-error" : ""}`} role={tried ? "alert" : undefined}>
            {chosen.length === 0 ? t("ba.pickOne") : t(tried && nameOk ? "booking.contactHint" : "booking.fillHint")}
          </div>
        </Reveal>
        {needLogin && <div className="muted t-sm mb-8">{t("booking.loginWhy")}</div>}

        <motion.button className="cta booking-submit" disabled={sending || full} whileTap={TAP} onClick={submit}>
          {sending ? t("booking.sending") : needLogin ? t("booking.loginFirst") : t("ba.submit", { n: chosen.length })}
        </motion.button>
      </div>
    </motion.div>
  );
}
