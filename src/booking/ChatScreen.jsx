// Полноэкранный чат по брони (турист и кабинет агентства/гида). side: "tourist" | "agency".
// booking: { id, code, status, date, exp: { title }, createdAt, updatedAt }.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, MapPin, Smile, SendHorizontal, Ticket, X, Pencil, Reply, Check } from "lucide-react";
import { useSettings } from "../settings-context";
import { fetchTrip } from "./booking-api";
import { AGENCY_QUICK, CLOSED, EMOJI, QUICK, TRIP_QUICK, freshStatus } from "./chat-state";
import { pointText, useMessageTranslate } from "./chat-extras";
import { getPosition } from "../routing";
import { useBookingChat } from "./useBookingChat";
import { ChatBubble } from "./ChatBubble";
import { ChatMenu } from "./ChatMenu";
import { ReportDialog } from "../ReportDialog";
import "./chat.css";

const TOAST_MS = 1800;
const FLASH_MS = 1000;
const NEAR_BOTTOM = 160;
const PREVIEW = 140;

// высота и сдвиг видимой области: на iOS клавиатура не меняет layout viewport
function useVisualViewport() {
  const [box, setBox] = useState(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const update = () => setBox({ h: vv.height, top: vv.offsetTop });
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return box;
}

const onVisibility = (cb) => {
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
};
const isVisible = () => document.visibilityState === "visible";

export function ChatScreen({ booking, side, agencyName, onBack, onTicket }) {
  const { t, loc, locale, lang, fmtDate } = useSettings();
  const visible = useSyncExternalStore(onVisibility, isVisible);
  const chat = useBookingChat({ bookingId: booking.id, side, booking, visible });
  const { items, byId, error, reload, readState, userId, mine, send, retry, edit, remove, react } = chat;
  const [translations, translate] = useMessageTranslate(lang);
  const vv = useVisualViewport();
  const [trip, setTrip] = useState(null);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [menu, setMenu] = useState(null);
  const [reporting, setReporting] = useState(null); // сообщение, на которое жалуются
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [flash, setFlash] = useState(null);
  const listRef = useRef(null);
  const taRef = useRef(null);
  const stick = useRef(true);
  const seenLast = useRef(null);

  useEffect(() => {
    if (side !== "tourist" || !booking.id) return undefined;
    let off = false;
    fetchTrip(booking.id).then((d) => !off && setTrip(d), () => {});
    return () => {
      off = true;
    };
  }, [side, booking.id]);

  const status = freshStatus(trip?.status, chat.status);
  const closed = CLOSED.includes(status);
  const name = agencyName || (side === "tourist" ? trip?.agency?.name : "") || t(side === "tourist" ? "chat.agency" : "chat.tourist");
  const exp = booking.exp ? loc(booking.exp) : null;
  const statusKind = closed ? "closed" : status === "pending" || !status ? "pending" : "confirmed";
  const hasMessages = Boolean(items?.some((x) => !x.system));

  const time = useCallback(
    (iso) => {
      try {
        return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
      } catch {
        return "";
      }
    },
    [locale]
  );
  const whoOf = (m) => {
    if (side === "agency") return t("chat.tourist");
    return m.from_guide ? t("chat.guide") : t("chat.agency");
  };

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), TOAST_MS);
  }, []);

  // автопрокрутка вниз: при первой загрузке, на своё сообщение и если человек уже внизу
  const last = items?.[items.length - 1];
  useEffect(() => {
    const el = listRef.current;
    if (!el || !last) return;
    const first = seenLast.current === null;
    const own = !last.system && mine(last);
    if (first || own || stick.current) el.scrollTo({ top: el.scrollHeight, behavior: first ? "auto" : "smooth" });
    seenLast.current = last.id;
  }, [last, mine]);

  const onScroll = () => {
    const el = listRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM;
  };

  // поле растёт до ~5 строк
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 124)}px`;
  }, [text]);

  const jump = useCallback((id) => {
    const el = listRef.current?.querySelector(`[data-msg="${CSS.escape(String(id))}"]`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    setFlash(id);
    setTimeout(() => setFlash(null), FLASH_MS);
  }, []);

  const quoteOf = (m) => {
    if (!m.reply_to) return null;
    const o = byId.get(m.reply_to);
    if (!o) return null;
    return { who: mine(o) ? t("chat.you") : whoOf(o), text: o.deleted_at ? t("chat.deleted") : o.body.slice(0, PREVIEW) };
  };

  const guard = async (promise) => {
    const ok = await promise;
    if (!ok) showToast(t("chat.actionFailed"));
    return ok;
  };

  function submit() {
    const body = text.trim();
    if (!body) return;
    if (editing) {
      const m = editing;
      guard(edit(m.id, body)).then((ok) => {
        if (ok || taRef.current?.value) return; // пока ждали ответа, начали писать новое — его не трогаем
        setEditing(m); // правку не теряем
        setText(body);
      });
      setEditing(null);
    } else {
      send(body, replyTo?.id || null);
      setReplyTo(null);
    }
    setText("");
    setEmojiOpen(false);
    stick.current = true;
  }

  function startReply(m) {
    setEditing(null);
    setReplyTo(m);
    taRef.current?.focus();
  }
  function startEdit(m) {
    setReplyTo(null);
    setEditing(m);
    setText(m.body);
    taRef.current?.focus();
  }
  // готовый ответ — в поле, а не сразу в чат: его поправят под туриста
  function insert(phrase) {
    setText((v) => (v.trim() ? `${v.trimEnd()} ${phrase}` : phrase));
    taRef.current?.focus();
  }
  // точку только вставляем: отправляет человек сам
  async function addPoint() {
    showToast(t("chat.pointFind"));
    const p = await getPosition();
    if (p) setText(pointText(p));
    else showToast(t("nav.geoDenied"));
  }
  function cancelBar() {
    if (editing) setText("");
    setEditing(null);
    setReplyTo(null);
  }
  async function copy(m) {
    try {
      await navigator.clipboard.writeText(m.body);
      showToast(t("chat.copied"));
    } catch {
      showToast(t("chat.actionFailed"));
    }
  }

  const onKey = (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    if (window.matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      submit();
    }
  };

  const bar = editing || replyTo;
  const barWho = editing ? t("chat.editing") : mine(replyTo || {}) ? t("chat.you") : replyTo ? whoOf(replyTo) : "";
  const style = vv ? { height: vv.h, top: vv.top } : undefined;

  return (
    <div className="cs" style={style}>
      <header className="cs-head">
        <button type="button" className="icon-btn" onClick={onBack} aria-label={t("common.back")}>
          <ChevronLeft size={20} />
        </button>
        <span className="cs-avatar" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
        <span className="cs-head-text">
          <b>{name}</b>
          <span>{t("chat.booking", { code: booking.code })}</span>
        </span>
        {onTicket && (
          <button type="button" className="pill cs-ticket" onClick={onTicket}>
            <Ticket size={14} /> {t("chat.ticket")}
          </button>
        )}
      </header>

      {(exp?.title || booking.date) && (
        <div className="cs-tour">
          <span className="cs-tour-title">{exp?.title}</span>
          {booking.date && <span className="cs-tour-date">{fmtDate(booking.date)}</span>}
          <span className={`cs-badge is-${statusKind}`}>
            {t(statusKind === "pending" ? "chat.statusPending" : statusKind === "closed" ? "chat.statusClosed" : "chat.statusConfirmed")}
          </span>
        </div>
      )}

      <div className="cs-list" ref={listRef} onScroll={onScroll} role="log" aria-live="polite">
        {items === null && !error && <div className="cs-note">{t("chat.loading")}</div>}
        {items === null && error && (
          <div className="cs-note is-bad" role="alert">
            {t("chat.loadError")}
            <button type="button" className="pill pill-sm cs-reload" onClick={reload}>{t("status.retry")}</button>
          </div>
        )}
        {items && !hasMessages && (
          <div className="cs-hello">
            <b>{t(side === "tourist" ? "chat.helloTitle" : "chat.emptyAgency")}</b>
            {side === "tourist" && <p>{t("chat.helloText")}</p>}
          </div>
        )}
        {items?.map((m) =>
          m.system ? (
            <div key={m.id} className="cs-sys">
              <span>{t(m.system)}</span>
            </div>
          ) : (
            <ChatBubble
              key={m.id}
              m={m}
              mine={mine(m)}
              side={side}
              who={whoOf(m)}
              quote={quoteOf(m)}
              userId={userId}
              readState={readState}
              time={time}
              flash={flash === m.id}
              tr={translations[m.id]}
              onTranslate={translate}
              onMenu={setMenu}
              onReact={(id, e) => guard(react(id, e))}
              onRetry={retry}
              onJump={jump}
            />
          )
        )}
      </div>

      <footer className="cs-foot">
        {closed ? (
          <div className="cs-note">{t("chat.closed")}</div>
        ) : (
          <>
            {items && !hasMessages && side === "tourist" && (
              <div className="cs-quick">
                {QUICK.map((k) => (
                  <button key={k} type="button" className="cs-chip" onClick={() => send(t(k))}>
                    {t(k)}
                  </button>
                ))}
              </div>
            )}
            {!editing && (side === "agency" || (hasMessages && statusKind === "confirmed")) && (
              <div className="cs-quick" role="group" aria-label={t("chat.templates")}>
                {(side === "agency" ? AGENCY_QUICK : TRIP_QUICK).map((k) => (
                  <button key={k} type="button" className="cs-chip" onClick={() => insert(t(k))}>
                    {t(k)}
                  </button>
                ))}
              </div>
            )}
            {bar && (
              <div className="cs-bar">
                {editing ? <Pencil size={16} /> : <Reply size={16} />}
                <span className="cs-bar-text">
                  <b>{barWho}</b>
                  <span>{bar.body.slice(0, PREVIEW)}</span>
                </span>
                <button type="button" className="cs-bar-x" onClick={cancelBar} aria-label={t("chat.cancel")}>
                  <X size={16} />
                </button>
              </div>
            )}
            {emojiOpen && (
              <div className="cs-emoji" role="group" aria-label={t("chat.emoji")}>
                {EMOJI.map((e) => (
                  <button key={e} type="button" onClick={() => setText((v) => v + e)}>
                    {e}
                  </button>
                ))}
              </div>
            )}
            <form
              className="cs-form"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <button type="button" className={`icon-btn ${emojiOpen ? "is-on" : ""}`} onClick={() => setEmojiOpen((v) => !v)} aria-label={t("chat.emoji")} aria-pressed={emojiOpen}>
                <Smile size={20} />
              </button>
              {!editing && !text && (
                <button type="button" className="icon-btn" onClick={addPoint} aria-label={t("chat.point")} title={t("chat.point")}>
                  <MapPin size={20} />
                </button>
              )}
              <textarea
                ref={taRef}
                className="cs-input"
                rows={1}
                maxLength={2000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onKey}
                placeholder={t("chat.placeholder")}
                aria-label={t("chat.placeholder")}
              />
              <button type="submit" className="cs-send" disabled={!text.trim()} aria-label={t(editing ? "chat.save" : "chat.send")}>
                {editing ? <Check size={20} /> : <SendHorizontal size={20} />}
              </button>
            </form>
          </>
        )}
      </footer>

      {menu && (
        <ChatMenu
          m={menu}
          mine={mine(menu)}
          userId={userId}
          onClose={() => setMenu(null)}
          onReact={(id, e) => guard(react(id, e))}
          onReply={startReply}
          onEdit={startEdit}
          onCopy={copy}
          onTranslate={translate}
          onDelete={(m) => guard(remove(m.id))}
          onReport={setReporting}
        />
      )}
      {reporting && <ReportDialog target={{ kind: "message", id: reporting.id }} onClose={() => setReporting(null)} />}
      {toast && <div className="cs-toast" role="status">{toast}</div>}
    </div>
  );
}
