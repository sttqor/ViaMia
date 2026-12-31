// «Поездка» внутри билета: время встречи, гид, программа, связь. Чат — отдельный экран (ChatScreen).
// Гид и контакты приходят из базы (my_trip) только после подтверждения агентством.
import { motion } from "motion/react";
import { CalendarPlus, Clock, MessageCircle, Navigation, Phone, Send, UserRound } from "lucide-react";
import { useSettings } from "../settings-context";
import { useAuth } from "../auth-context";
import { MiniMap } from "../components/ui.jsx";
import { TZ, icsText } from "./trip-time";
import "./booking.css";
import "./chat.css"; // .cs-note — ошибка и «повторить»

// файл .ics: телефон и компьютер открывают его в своём календаре
function saveIcs(code, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: `${code}.ics` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const digits = (p) => (p || "").replace(/[^\d+]/g, "");
const tgLink = (tg) => {
  const v = (tg || "").trim().replace(/^(?:https?:\/\/)?t\.me\//i, "").replace(/^@/, "").replace(/\/+$/, "");
  return /^[A-Za-z0-9_]{5,32}$/.test(v) ? `https://t.me/${v}` : null; // только имя пользователя Telegram
};

// info — useTrip(booking) из билета
export function TripBlock({ booking, info, onNavigate }) {
  const { t, loc, fmtWhen } = useSettings();
  const { user } = useAuth();
  const exp = booking.exp;
  const canChat = Boolean(user && booking.id);

  const { trip, status, meetAt, note, saved, failed, reload } = info;
  const guide = trip?.guide;
  const agency = trip?.agency;
  const plan = exp.itinerary || [];
  const meetLabel = meetAt
    ? fmtWhen(new Date(meetAt), { timeZone: TZ, weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
    : null;

  const phone = guide?.phone || agency?.phone;
  const tg = tgLink(agency?.telegram);

  return (
    <motion.div className="trip" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      {saved && <div className="muted t-sm trip-hint" role="status">{t("trip.saved")}</div>}
      {failed && (
        <div className="cs-note is-bad" role="alert">
          {t("trip.loadError")}
          <button type="button" className="pill pill-sm cs-reload" onClick={reload}>{t("status.retry")}</button>
        </div>
      )}

      {status === "pending" && (
        <section className="card panel trip-later">
          <div className="row gap-6"><Clock size={16} color="var(--terracotta)" /> <span className="t-sm">{t("chat.meetLater")}</span></div>
        </section>
      )}

      {status === "confirmed" && meetLabel && (
        <section className="card panel trip-meet">
          <div className="row gap-6"><Clock size={16} color="var(--terracotta)" /> <b>{t("trip.meet")}</b></div>
          <div className="trip-akjol">{t("trip.akjol")}</div>
          <div className="t-lg b">{meetLabel}</div>
          {exp.meeting && <div className="muted t-sm">{exp.meeting}</div>}
          {/* карта остаётся в кэше: в день поездки точка встречи видна и без сети */}
          {exp.lat != null && exp.lng != null && <div className="mt-8"><MiniMap lat={exp.lat} lng={exp.lng} label={exp.place} /></div>}
          <div className="trip-acts">
            {exp.lat != null && onNavigate && (
              <button className="cta ghost" onClick={() => onNavigate(exp)}>
                <Navigation size={16} /> {t("trip.howToGet")}
              </button>
            )}
            <button className="cta ghost" onClick={() => saveIcs(booking.code, icsText(booking, loc(exp), meetAt))}>
              <CalendarPlus size={16} /> {t("trip.calendar")}
            </button>
          </div>
        </section>
      )}

      {guide && (
        <section className="card panel">
          <b className="mb-8">{t("trip.guide")}</b>
          <div className="bk-guide">
            {guide.photo_url ? <img className="bk-guide-photo" src={guide.photo_url} alt="" /> : <span className="bk-guide-photo"><UserRound size={24} /></span>}
            <span className="grow">
              <span className="t-md b">{guide.name}</span>
              {guide.langs?.length > 0 && <span className="muted t-sm">{guide.langs.join(", ")}</span>}
            </span>
          </div>
        </section>
      )}

      {note && status === "confirmed" && (
        <section className="card panel">
          <b>{t("trip.note")}</b>
          <p className="t-sm trip-note">{note}</p>
        </section>
      )}

      {plan.length > 0 && (
        <section className="card panel">
          <b className="mb-8">{t("trip.plan")}</b>
          <ol className="bk-plan">
            {plan.map((p, i) => (
              <li key={i}>
                <span className="bk-plan-time">{p.time}</span>
                <span className="bk-plan-dot" aria-hidden="true" />
                <span className="bk-plan-title">{p.title}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {(phone || tg) && (
        <section className="card panel">
          <b className="mb-8">{t("trip.contact", { name: agency?.name || "" })}</b>
          <div className="bk-contacts">
            {phone && <a className="pill" href={`https://wa.me/${digits(phone).replace("+", "")}`} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a>}
            {tg && <a className="pill" href={tg} target="_blank" rel="noreferrer"><Send size={14} /> Telegram</a>}
            {phone && <a className="pill" href={`tel:${digits(phone)}`}><Phone size={14} /> {t("trip.call")}</a>}
          </div>
        </section>
      )}

      {!canChat && booking.synced && <div className="muted t-xs trip-hint">{t("trip.loginForChat")}</div>}
    </motion.div>
  );
}
