// Колокольчик: события по броням (подтвердили, отклонили, гид назначен, новое сообщение…).
// Приходят сразу через Supabase Realtime; список — нижний лист. onOpen(bookingId) — открыть поездку.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Bell, X } from "lucide-react";
import { useSettings } from "../settings-context";
import { useContent } from "../content-context";
import { useAuth } from "../auth-context";
import { fetchEvents, markEventsRead, pokeEvents, subscribeEvents } from "./booking-api";
import { useBackClose } from "../useBackClose.js";
import "./booking.css";
import "./chat.css"; // .cs-note — ошибка и «повторить»

export function EventsBell({ onOpen }) {
  const { t, loc, fmtDate } = useSettings();
  const { allTours } = useContent();
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [state, setState] = useState("loading"); // loading | ok | error
  const [open, setOpen] = useState(false);
  useBackClose(open, () => setOpen(false)); // системная «назад» закрывает лист

  // страница под листом не крутится
  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!user) return;
    let off = false;
    const load = () =>
      fetchEvents()
        .then((d) => {
          if (off) return;
          setEvents(d);
          setState("ok");
        })
        .catch(() => !off && setState("error"));
    load();
    const unsub = subscribeEvents(`user-${user.id}`, load);
    return () => {
      off = true;
      unsub();
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- новый объект user — не повод переподписываться

  if (!user) return null;
  const unread = events.filter((e) => !e.read_at).length;

  function toggle() {
    setOpen((o) => !o);
    if (!open && unread) {
      markEventsRead().catch(() => {});
      setEvents((l) => l.map((e) => ({ ...e, read_at: e.read_at || new Date().toISOString() })));
    }
  }

  const text = (e) => {
    const p = e.payload || {};
    const tour = loc(allTours.find((x) => x.title === p.tour))?.title || p.tour || ""; // в событии — русское название
    const date = p.date ? fmtDate(p.date) : "";
    if (e.kind === "message") return t("bell.message", { text: p.text || "" });
    if (e.kind === "declined") return t("bell.declined", { tour, date }) + (p.reason ? ` ${t("bell.reason", { reason: p.reason })}` : "");
    if (e.kind === "guide_message") return t("bell.guideMessage", { name: p.name || "", text: p.text || "" });
    if (e.kind === "assigned") return t("bell.assigned", { tour, date: p.time ? `${date}, ${p.time}` : date });
    return t(`bell.${e.kind}`, { tour, date });
  };

  return (
    <>
      <button className="icon-btn bell-btn" onClick={toggle} aria-label={t("bell.title")} aria-expanded={open}>
        <Bell size={18} />
        {unread > 0 && <span className="bk-badge bell-count">{unread}</span>}
      </button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <>
              <motion.div className="bell-backdrop" onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
              <motion.div
                className="bell-sheet"
                role="dialog"
                aria-label={t("bell.title")}
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", bounce: 0, duration: 0.32 }}
              >
                <div className="row between mb-8">
                  <b className="t-lg">{t("bell.title")}</b>
                  <button className="icon-btn" onClick={() => setOpen(false)} aria-label={t("map.poi.close")}><X size={18} /></button>
                </div>
                {events.length === 0 && state !== "error" && <div className="bk-chat-empty">{t(state === "ok" ? "bell.empty" : "chat.loading")}</div>}
                {events.length === 0 && state === "error" && (
                  <div className="cs-note is-bad" role="alert">
                    {t("bell.error")}
                    <button type="button" className="pill pill-sm cs-reload" onClick={pokeEvents}>{t("status.retry")}</button>
                  </div>
                )}
                <ul className="bell-list">
                  {events.map((e) => (
                    <li key={e.id}>
                      <button
                        onClick={() => {
                          setOpen(false);
                          onOpen?.(e.booking_id);
                        }}
                      >
                        <span className="t-sm">{text(e)}</span>
                        <span className="muted t-xs">{fmtDate(new Date(e.created_at).toLocaleDateString("en-CA"))}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
