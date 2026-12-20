// Вкладка «Маршрут» в режиме «с гидом»: дорогу знает гид, поэтому вместо карты — поездки.
// Ближайшая поездка (встреча, гид, программа), остальные брони и туры из маршрута, которые ещё не забронированы.
// Классы те же, что у «Маршрута» и «поездки» в билете — стиль не отличается от соседних экранов.
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check, Clock, Compass, MapPin, MessageCircle, Navigation, Route as RouteIcon, UserRound } from "lucide-react";
import { useSettings } from "../settings-context";
import { useAuth } from "../auth-context";
import { fetchTrip } from "../booking/booking-api";
import { EASE_OUT, TAP } from "../components/shared";
import { MiniMap } from "../components/ui.jsx";
import { durationMinutes } from "../i18n";
import { bookableInRoute } from "../guided-route";
import "../booking/booking.css";

const TZ = "Asia/Bishkek";
const ACTIVE = ["pending", "confirmed", undefined];
const dayKey = (d) => d.toLocaleDateString("en-CA", { timeZone: TZ });

// какой пункт программы идёт сейчас (только в день тура): последний, чьё время уже наступило
function nowIndex(plan) {
  const hm = new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
  let at = -1;
  plan.forEach((p, i) => {
    if (/^\d{1,2}:\d{2}$/.test(p.time || "") && p.time.padStart(5, "0") <= hm) at = i;
  });
  return at;
}

// сколько длится тур: от первого до последнего пункта программы, а без времени в программе — из карточки тура
function tourMinutes(exp, plan) {
  const ts = plan
    .map((p) => /^(\d{1,2}):(\d{2})$/.exec(p.time || ""))
    .filter(Boolean)
    .map((m) => Number(m[1]) * 60 + Number(m[2]));
  if (ts.length > 1 && ts[ts.length - 1] > ts[0]) return ts[ts.length - 1] - ts[0];
  return exp.duration ? durationMinutes(exp.duration) : 0;
}

// гид и время встречи приходят из базы после подтверждения; нет сети — карточка просто без них
function useTrip(booking) {
  const { user } = useAuth();
  const [trip, setTrip] = useState(null);
  const id = user && booking?.id;
  useEffect(() => {
    if (!id) return undefined;
    let off = false;
    fetchTrip(id)
      .then((d) => !off && setTrip(d))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [id, booking?.status]);
  return id ? trip : null;
}

function NextTrip({ booking, onOpenTicket, onOpenChat, onNavigate }) {
  const { t, loc, locale, fmtDate, fmtDuration } = useSettings();
  const trip = useTrip(booking);
  const exp = loc(booking.exp);
  const status = trip?.status || booking.status || "pending";
  const meetAt = trip?.meet_at || booking.meetAt;
  const guide = trip?.guide;
  const plan = exp.itinerary || [];
  const now = new Date();
  const today = booking.date === dayKey(now);
  const tomorrow = booking.date === dayKey(new Date(now.getTime() + 86400000));
  const when = meetAt
    ? new Intl.DateTimeFormat(locale, { timeZone: TZ, weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(meetAt))
    : fmtDate(booking.date);
  const soon = today ? t("booking.today") : tomorrow ? t("booking.tomorrow") : null;
  const current = today ? nowIndex(plan) : -1;
  const mins = tourMinutes(exp, plan);
  const hasPoint = exp.lat != null && exp.lng != null;

  return (
    <div className="section-pad trip">
      {(mins > 0 || plan.length > 0) && (
        <div className="route-stats-pill">
          {mins > 0 && (
            <div className="route-stat">
              <div className="route-stat-value">
                <Clock size={16} color="var(--terracotta)" /> {fmtDuration(mins)}
              </div>
              <span className="route-stat-label">{t("route.time")}</span>
            </div>
          )}
          {mins > 0 && plan.length > 0 && <div className="route-stat-divider" />}
          {plan.length > 0 && (
            <div className="route-stat">
              <div className="route-stat-value">
                <RouteIcon size={16} color="var(--terracotta)" /> {plan.length}
              </div>
              <span className="route-stat-label">{t("route.points")}</span>
            </div>
          )}
        </div>
      )}

      <section className="card panel">
        {status === "confirmed" ? (
          <div className="row gap-6 ticket-status is-ok">
            <Check size={16} /> {t("ticket.confirmed")}
            {soon && ` · ${soon}`}
          </div>
        ) : (
          <div className="row gap-6 ticket-status">
            <Clock size={16} /> {t("ticket.pending")}
          </div>
        )}
        <div className="ticket-title">{exp.title}</div>
        <div className="t-sm b">{when}</div>
        {exp.meeting && <div className="muted t-sm">{exp.meeting}</div>}

        {guide && (
          <div className="bk-guide mt-8">
            {guide.photo_url ? (
              <img className="bk-guide-photo" src={guide.photo_url} alt="" />
            ) : (
              <span className="bk-guide-photo">
                <UserRound size={24} />
              </span>
            )}
            <span className="grow">
              <span className="t-md b">{guide.name}</span>
              {guide.langs?.length > 0 && <span className="muted t-sm">{guide.langs.join(", ")}</span>}
            </span>
          </div>
        )}

        {hasPoint && (
          <motion.button className="cta mt-8" whileTap={TAP} onClick={() => onNavigate(exp)}>
            <Navigation size={18} /> {t("gr.toMeeting")}
          </motion.button>
        )}
        <motion.button className={`cta ghost ${hasPoint ? "" : "mt-8"}`} whileTap={TAP} onClick={() => (booking.id && onOpenChat ? onOpenChat(booking) : onOpenTicket(booking))}>
          <MessageCircle size={18} /> {t("gr.chat")}
        </motion.button>
      </section>

      {plan.length > 0 && (
        <section className="card panel">
          <b className="mb-8">{t("trip.plan")}</b>
          <ol className="bk-plan">
            {plan.map((p, i) => (
              <li key={i} className={current < 0 ? "" : i < current ? "is-past" : i === current ? "is-now" : ""}>
                <span className="bk-plan-time">{p.time}</span>
                <span className="bk-plan-dot" aria-hidden="true" />
                <span className="bk-plan-title">{p.title}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {hasPoint && (
        <section className="card panel">
          <div className="row gap-6 mb-8">
            <MapPin size={16} color="var(--terracotta)" /> <b>{t("detail.meeting")}</b>
          </div>
          <MiniMap lat={exp.lat} lng={exp.lng} label={exp.place} />
        </section>
      )}
    </div>
  );
}

export function GuidedRouteView({ bookings, routeItems, onBookAll, onOpenTicket, onOpenChat, onOpenExp, onGoToTours, onNavigate }) {
  const { t, loc, fmtDate } = useSettings();
  const today = dayKey(new Date());
  // предстоящие — ждут ответа или подтверждены и дата не прошла; ближайшая — первой
  const upcoming = bookings.filter((b) => ACTIVE.includes(b.status) && !(b.date < today)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const [next, ...rest] = upcoming;
  const booked = new Set(upcoming.map((b) => b.exp?.id));
  const wanted = routeItems.filter((e) => !e.selfGuided && !booked.has(e.id));

  if (!next && wanted.length === 0) {
    return (
      <div className="section-pad-bottom gr-empty">
        <motion.div
          className="card ornament-accent empty-state"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE_OUT }}
        >
          <span className="ico">
            <Compass size={40} color="var(--terracotta)" />
          </span>
          <h3>{t("gr.emptyTitle")}</h3>
          <p className="muted">{t("gr.emptyText")}</p>
          <motion.button className="cta" whileTap={TAP} onClick={onGoToTours}>
            {t("route.goTours")}
          </motion.button>
        </motion.div>
      </div>
    );
  }

  return (
    <>
      {next && <NextTrip booking={next} onOpenTicket={onOpenTicket} onOpenChat={onOpenChat} onNavigate={onNavigate} />}

      {(rest.length > 0 || wanted.length > 0) && (
        <div className={next ? "section-pad-bottom" : "section-pad"}>
          <div className="row between mb-12">
            <b className="t-lg">{t("gr.more")}</b>
            <button className="text-btn" onClick={onGoToTours}>
              {t("route.goTours")}
            </button>
          </div>
          {rest.map((b) => {
            const exp = loc(b.exp);
            const status = b.status || "pending";
            return (
              <motion.button key={b.code} className="card route-place-card gr-row" whileTap={TAP} onClick={() => onOpenTicket(b)}>
                <span className="route-place-row">
                  <img src={exp.image} alt="" className="route-place-thumb" />
                  <span className="route-place-info">
                    <span className="route-place-title">{exp.title}</span>
                    <span className="route-place-meta">{fmtDate(b.date)}</span>
                    <span className={`trip-status is-${status}`}>{t(`trip.status.${status}`)}</span>
                  </span>
                </span>
              </motion.button>
            );
          })}
          {wanted.map((raw) => {
            const exp = loc(raw);
            return (
              <motion.button key={raw.id} className="card route-place-card gr-row" whileTap={TAP} onClick={() => onOpenExp(raw)}>
                <span className="route-place-row">
                  <img src={exp.image} alt="" className="route-place-thumb" />
                  <span className="route-place-info">
                    <span className="route-place-title">{exp.title}</span>
                    <span className="route-place-meta">{t("gr.notBooked")}</span>
                    <span className="route-link">{t("detail.pickDate")}</span>
                  </span>
                </span>
              </motion.button>
            );
          })}
          {onBookAll && (
            <motion.button className="cta mt-12" whileTap={TAP} onClick={onBookAll}>
              {t("ba.open", { n: bookableInRoute(bookings, routeItems).length })}
            </motion.button>
          )}
        </div>
      )}
    </>
  );
}
