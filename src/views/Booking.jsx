import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { BadgeCheck, ChevronLeft, Phone, User, Users } from "lucide-react";
import { makeCode, upcomingDates } from "../data";
import { durationMinutes, weekdayShort } from "../i18n";
import { startTimes } from "../start-times";
import { paymentsOn } from "../api";
import { bookingErrorText, guestsMax, isDayFull, isStaleTour } from "../booking/booking-request";
import { dayNote, dayText, pickSlot, seatsAt, seatsOn } from "../booking/seats";
import { useSeats } from "../booking/useSeats";
import { payRows } from "../booking/trip-time";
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

export function Booking({ exp: opened, defaults, onBack, onConfirm }) {
  const { byId, refresh } = useContent();
  const raw = byId(opened.id) || opened; // цена — свежая, а не та, что была при открытии
  const settings = useSettings();
  const { t, loc, money, bookingFee, plural, fmtDate, fmtDuration, lang } = settings;
  const exp = loc(raw);
  const dates = useMemo(() => upcomingDates(), []);
  const times = startTimes(raw);
  const [seatsOf, reloadSeats] = useSeats([raw]);
  const seats = seatsOf[raw.id];
  const [dayPicked, setDate] = useState(null); // null — ещё не выбирали: стоим на первом свободном дне
  const [timePicked, setStartTime] = useState(null);
  const { date, time: startTime, left } = pickSlot({ seats, dates, times, date: dayPicked, time: timePicked });
  const [wanted, setGuests] = useState(2);
  const groupMost = guestsMax([raw]);
  const most = Math.min(groupMost, Math.max(1, left));
  const guests = Math.min(wanted, most);
  const leftText = dayText(left, groupMost, settings);
  const [name, setName] = useState(defaults?.name || "");
  const [contact, setContact] = useState(defaults?.contact || "");
  const total = exp.price == null ? null : exp.price * guests; // в USD; null — цена по запросу
  const nameOk = name.trim().length >= 2;
  const contactOk = readContact(contact) !== null;
  const canSubmit = nameOk && contactOk;
  const [sending, setSending] = useState(false);
  const [code] = useState(makeCode); // один код на форму: повтор после обрыва связи не создаст вторую заявку
  const [sendError, setSendError] = useState(null); // сама ошибка: текст — при показе, по свежему туру
  const [tried, setTried] = useState(false); // нажимали «отправить» с пустыми полями
  const nameRef = useRef(null);
  const contactRef = useRef(null);
  // бронь — только из аккаунта: иначе не прислать подтверждение, гида и сообщения
  const { enabled: authOn, user } = useAuth();
  const needLogin = authOn && !user;
  const [askLogin, setAskLogin] = useState(false);
  // системная «назад» со входа — обратно в форму (поля целы), а не к туру
  const closeLogin = useBackClose(askLogin && needLogin, () => setAskLogin(false));

  useEffect(() => track("booking_start", raw.id), [raw.id]);

  const inFlight = useRef(false); // двойной тап быстрее перерисовки: state ещё старый, ref — нет
  async function submit() {
    if (sending || inFlight.current) return;
    if (!canSubmit) {
      setTried(true);
      (nameOk ? contactRef : nameRef).current?.focus();
      return;
    }
    if (needLogin) {
      setAskLogin(true); // вход по коду, поля формы сохранятся
      return;
    }
    inFlight.current = true;
    setSending(true);
    setSendError(null);
    try {
      await onConfirm({
        exp: raw,
        date,
        startTime,
        guests,
        total,
        name: name.trim(),
        contact: readContact(contact),
        status: "pending",
        createdAt: new Date().toISOString(),
        code,
      });
    } catch (err) {
      console.warn("Заявка не отправилась", err);
      if (isStaleTour(err)) await refresh();
      if (isDayFull(err)) reloadSeats();
      setSendError(err);
      inFlight.current = false;
      setSending(false);
    }
  }

  if (askLogin && needLogin) return <LoginScreen why="book" onBack={closeLogin} />;

  const dayLabel = (d, i) => (i === 0 ? t("booking.today") : i === 1 ? t("booking.tomorrow") : weekdayShort(d.date, lang));

  return (
    <motion.div className="gyg-scroll screen" {...SCREEN_IN}>
      <div className="screen-head">
        <button className="icon-btn" onClick={onBack} aria-label={t("common.back")}><ChevronLeft size={20} /></button>
        <b>{t("booking.title")}</b>
      </div>
      <div className="screen-body">
        <div className="booking-summary">
          <img src={exp.image} alt="" />
          <div>
            <div className="booking-summary-title">{exp.title}</div>
            <div className="muted">{fmtDuration(durationMinutes(exp.duration))} · {exp.place}</div>
            {exp.agencyName && (
              <div className="row gap-4 muted t-sm">
                {t("detail.organizer")}: {exp.agencyName}
                {raw.agencyVerified && <BadgeCheck size={14} color="var(--green)" aria-label={t("label.verified")} />}
              </div>
            )}
          </div>
        </div>
        <b>{t("booking.when")}</b>
        <DateRow dates={dates} value={date} onChange={setDate} dayLabel={dayLabel} label={t("booking.when")} thumbId="date-thumb" noteOf={(key) => dayNote(seatsOn(seats, key, times), wanted, settings)} />
        {leftText && <div className={`form-hint ${left > 0 ? "" : "is-error"}`} role="status">{leftText}</div>}

        {times.length > 1 && (
          <>
            <b>{t("booking.startTime")}</b>
            <StartTimes times={times} value={startTime} onChange={setStartTime} full={(x) => seatsAt(seats, date, x) <= 0} />
          </>
        )}

        <b>{t("booking.guests")}</b>
        <div className="guests-box">
          <span className="row"><Users size={16} /> <Ticker value={plural("pl.guests", guests)} /></span>
          <div className="row">
            <button className="icon-btn" aria-label={t("booking.fewer")} disabled={guests <= 1} onClick={() => setGuests(guests - 1)}>−</button>
            <button className="icon-btn" aria-label={t("booking.more")} disabled={guests >= most} onClick={() => setGuests(guests + 1)}>+</button>
          </div>
        </div>

        <b>{t("booking.contacts")}</b>
        <div className="stack-10 form-fields">
          <div className={`search ${tried && !nameOk ? "is-invalid" : ""}`}>
            <User size={18} color="var(--muted-2)" />
            <input
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("booking.name")}
              aria-label={t("booking.name")}
              autoComplete="name"
              maxLength={80}
              aria-invalid={tried && !nameOk}
            />
          </div>
          <div className={`search ${tried && !contactOk ? "is-invalid" : ""}`}>
            <Phone size={18} color="var(--muted-2)" />
            <input
              ref={contactRef}
              value={contact}
              onChange={(e) => setContact(typeContact(e.target.value))}
              placeholder={t("booking.contact")}
              aria-label={t("booking.contact")}
              autoComplete="tel"
              maxLength={120}
              aria-invalid={tried && !contactOk}
            />
          </div>
        </div>
        <div className="muted mb-16">{t("booking.note")}</div>

        <dl className="pay-plan">
          {total != null && (
            <div>
              <dt>{money(exp.price)} × {plural("pl.guests", guests)}</dt>
              <dd className="t-lg"><Ticker value={money(total)} /></dd>
            </div>
          )}
          {payRows({ total, fee: paymentsOn && total > 0 ? bookingFee(total) : null, date, startTime, freeCancel: raw.freeCancel }, settings).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>

        <Reveal show={Boolean(sendError)}>
          <div ref={revealError} className="form-error" role="alert">{bookingErrorText(sendError, raw, { t, fmtDate, fmtDuration }) || t("booking.error")}</div>
        </Reveal>

        <Reveal show={!canSubmit}>
          <div className={`form-hint ${tried ? "is-error" : ""}`} role={tried ? "alert" : undefined}>
            {/* имя есть, а контакт короткий — сказать, что именно не так */}
            {t(tried && nameOk ? "booking.contactHint" : "booking.fillHint")}
          </div>
        </Reveal>

        {needLogin && <div className="muted t-sm mb-8">{t("booking.loginWhy")}</div>}

        <motion.button className="cta booking-submit" disabled={sending || left <= 0} whileTap={TAP} onClick={submit}>
          {sending
            ? t("booking.sending")
            : needLogin
              ? t("booking.loginFirst")
              : total == null
              ? t("booking.submitRequest")
              : t("booking.submit", { total: money(total) })}
        </motion.button>
      </div>
    </motion.div>
  );
}
