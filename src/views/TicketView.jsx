import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Calendar, Check, ChevronLeft, Clock, CreditCard, MapPin, MessageCircle, Ticket, User, X } from "lucide-react";
import { useSettings } from "../settings-context";
import { EASE_OUT, SCREEN_IN, TAP } from "../components/shared";
import { Reveal } from "../components/ui.jsx";
import { TripBlock } from "../booking/TripBlock.jsx";
import { paymentsOn } from "../api";
import { usePayment } from "../usePayment.js";
import { useAuth } from "../auth-context";
import { useTrip } from "../booking/useTrip";

// страница оплаты Freedom Pay, потом вернёт на сайт (src/pay-return.js)
const openPayPage = (url) => {
  window.location.href = url;
};

export function TicketView({ booking, payReturn, onClose, onCancel, onOpenChat, onNavigate }) {
  const { t, loc, money, paidText, plural, fmtDate } = useSettings();
  const { user } = useAuth();
  const canChat = Boolean(user && booking.id && onOpenChat);
  const info = useTrip(booking);
  const { unread } = info;
  const exp = loc(booking.exp);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(false);
  // платить можно после подтверждения агентством, если цена известна и бронь уже в базе
  const canPay = paymentsOn && booking.status === "confirmed" && !booking.paidAt && booking.total > 0 && Boolean(booking.id);
  // вернулись после оплаты, а отметки в базе ещё нет: второй раз платить не предлагаем
  const checking = canPay && Boolean(payReturn?.ok);
  const dead = ["declined", "cancelled", "expired"].includes(booking.status);
  // бронь отменили, пока турист платил: Freedom Pay получил отказ (pay-result) и возвращает деньги сам
  const refunding = dead && Boolean(payReturn?.ok) && !booking.paidAt;
  const payFailed = canPay && payReturn && !payReturn.ok;
  const { feeText, paying, payError, pay } = usePayment(booking.id, canPay, openPayPage);

  async function doCancel() {
    setCancelling(true);
    setCancelError(false);
    try {
      await onCancel(booking);
    } catch (err) {
      console.warn("Отмена не прошла", err);
      setCancelError(true);
      setCancelling(false);
    }
  }

  return (
    <motion.div className="gyg-scroll screen" {...SCREEN_IN}>
      <div className="screen-head">
        <button className="icon-btn" onClick={onClose} aria-label={t("common.back")}><ChevronLeft size={20} /></button>
        <b>{t("ticket.title")}</b>
      </div>
      <div className="screen-body">
        <motion.div
          className="ticket"
          initial={{ opacity: 0, y: 28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", bounce: 0, duration: 0.42, delay: 0.1 }}
        >
          <img className="ticket-cover" src={exp.image} alt="" />
          <span className="orn-band ticket-orn" aria-hidden="true" />
          <div className="ticket-body">
            {booking.status === "confirmed" ? (
              <div className="row ticket-status is-ok">
                <motion.span
                  className="ico"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.3, delay: 0.35 }}
                >
                  <Check size={16} />
                </motion.span>
                {t("ticket.confirmed")}
              </div>
            ) : ["declined", "cancelled", "expired", "done"].includes(booking.status) ? (
              <div className={`row ticket-status ${booking.status === "done" ? "is-ok" : ""}`}>
                {booking.status === "done" ? <Check size={16} /> : <X size={16} />} {t(`ticket.${booking.status}`)}
              </div>
            ) : (
              <div className="row ticket-status">
                <Clock size={16} /> {t("ticket.pending")}
              </div>
            )}
            {booking.status === "confirmed" && <div className="ticket-akjol">{t("trip.akjol")}</div>}
            <div className="ticket-title">{exp.title}</div>
            <div className="ticket-lines">
              <div className="row muted"><Calendar size={14} /> {fmtDate(booking.date)}{booking.startTime && booking.status === "pending" ? `, ${booking.startTime}` : ""} · {plural("pl.guests", booking.guests)}</div>
              <div className="row top muted"><MapPin size={14} className="ico-top" /> {exp.meeting}</div>
              {booking.name && (
                <div className="row muted"><User size={14} /> {booking.name} · {booking.contact}</div>
              )}
              {booking.paidAt && (
                <div className="row ticket-paid"><CreditCard size={14} /> {t("ticket.paid")} <b className="ink">{paidText(booking.paidAmount, booking.paidCurrency)}</b></div>
              )}
              {!dead && <div className="row muted"><Ticket size={14} /> {t("ticket.payOnSite")} <b className="ink">{booking.total == null ? t("price.request") : money(booking.total)}</b></div>}
            </div>
          </div>
          <div className="ticket-cut" />
          <div className="ticket-code">
            {!dead && <span className="muted t-xs">{t("ticket.code")}</span>}
            <div>{booking.code}</div>
          </div>
        </motion.div>

        {booking.status === "declined" && booking.declineReason && (
          <div className="card panel mt-16 t-sm">{t("bell.reason", { reason: booking.declineReason })}</div>
        )}

        {dead && booking.paidAt && <p className="muted t-xs mt-16">{t("ticket.feeRefund")}</p>}
        {refunding && <div className="card panel mt-16 t-sm" role="status">{t("ticket.payReturned")}</div>}
        {checking && <div className="card panel mt-16 t-sm" role="status">{t("ticket.payChecking")}</div>}
        {payFailed && !payError && <div className="form-error mt-16" role="alert">{t("ticket.payFailed")}</div>}
        {canPay && !checking && (
          <motion.button className="cta mt-16" whileTap={TAP} disabled={paying} onClick={pay}>
            <CreditCard size={18} /> {paying ? t("ticket.paying") : t("ticket.pay", { total: feeText })}
          </motion.button>
        )}
        {canPay && !checking && <p className="muted t-xs mt-8">{t("ticket.feeHint")} {t("ticket.feeRefund")}</p>}
        <Reveal show={payError}>
          <div className="form-error mt-16" role="alert">{t("ticket.payError")}</div>
        </Reveal>

        {canChat && (
          <motion.button className="cta mt-16" whileTap={TAP} onClick={() => onOpenChat(booking)}>
            <MessageCircle size={18} /> {t("chat.goChat")}
            {unread > 0 && <span className="ticket-unread" aria-label={String(unread)}>{unread}</span>}
          </motion.button>
        )}

        <TripBlock booking={booking} info={info} onNavigate={onNavigate} />

        <Reveal show={cancelError}>
          <div className="form-error mt-16" role="alert">{t("ticket.cancelError")}</div>
        </Reveal>

        {booking.paidAt && booking.status === "confirmed" && <p className="muted t-xs mt-16">{t("ticket.paidCancel")}</p>}
        {onCancel && !checking && !booking.paidAt && ["pending", "confirmed"].includes(booking.status) && (
          <AnimatePresence mode="wait" initial={false}>
            {confirmCancel ? (
              <motion.div
                key="confirm"
                className="row mt-16"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
              >
                <motion.button className="pill grow-btn" whileTap={TAP} disabled={cancelling} onClick={() => setConfirmCancel(false)}>
                  {t("ticket.keep")}
                </motion.button>
                <motion.button className="cta grow-btn" whileTap={TAP} disabled={cancelling} onClick={doCancel}>
                  {t("ticket.confirmCancel")}
                </motion.button>
              </motion.div>
            ) : (
              <motion.button
                key="ask"
                className="text-btn text-btn-muted ticket-cancel"
                onClick={() => setConfirmCancel(true)}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                {t("ticket.cancel")}
              </motion.button>
            )}
          </AnimatePresence>
        )}
      </div>
    </motion.div>
  );
}
