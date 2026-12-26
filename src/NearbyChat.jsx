// Чат «туристов рядом» поверх карты: список разговоров → разговор. Логика — src/useNearbyChat.js.
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Ban, ChevronLeft, Flag, SendHorizontal, X } from "lucide-react";
import { useSettings } from "./settings-context";
import { ReportDialog } from "./ReportDialog";
import "./booking/booking.css";

const PANEL = { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: 24 }, transition: { type: "spring", bounce: 0, duration: 0.32 } };

export function Face({ name, avatar, className = "" }) {
  return <span className={`nearby-pin is-static ${className}`}>{avatar ? <img src={avatar} alt="" /> : (name || "?").slice(0, 1).toUpperCase()}</span>;
}

// open — "list" или id собеседника; peerInfo — { name, avatar } для нового разговора (из метки на карте);
// online — id тех, кто сейчас на карте (писать можно только им)
export function NearbyChat({ chat, open, peerInfo, online, onOpen, onClose }) {
  const { t } = useSettings();
  const thread = open !== "list" ? chat.threads.find((x) => x.peer === open) : null;
  const [unblocking, setUnblocking] = useState(false);

  // Esc закрывает окно
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div className="near-chat card" role="dialog" aria-label={t("near.chat")} {...PANEL}>
      {open === "list" ? (
        <>
          <div className="near-chat-head">
            <b className="grow">{t("near.chat")}</b>
            <button type="button" className="map-sheet-close" onClick={onClose} aria-label={t("map.poi.close")}>
              <X size={18} />
            </button>
          </div>
          {chat.threads.length === 0 ? (
            <div className="bk-chat-empty">{t("near.chatEmpty")}</div>
          ) : (
            <ul className="near-chat-threads">
              {chat.threads.map((x) => (
                <li key={x.peer}>
                  <button type="button" onClick={() => onOpen(x.peer)}>
                    <Face name={x.name} avatar={x.avatar} />
                    <span className="grow">
                      <b>{x.name || t("near.anon")}</b>
                      <small>{x.msgs.at(-1).body}</small>
                    </span>
                    {x.unread > 0 && <span className="near-chat-unread">{x.unread}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {chat.blockedCount > 0 && (
            <button
              type="button"
              className="near-chat-block near-chat-unblock"
              disabled={unblocking}
              onClick={() => {
                setUnblocking(true);
                chat.unblockAll().finally(() => setUnblocking(false));
              }}
            >
              {t("near.unblockAll", { n: chat.blockedCount })}
            </button>
          )}
        </>
      ) : (
        <Thread key={open} chat={chat} peer={open} online={online.includes(open)} thread={thread} info={thread || peerInfo} onBack={() => onOpen("list")} onClose={onClose} />
      )}
    </motion.div>
  );
}

function Thread({ chat, peer, online, thread, info, onBack, onClose }) {
  const { t, locale } = useSettings();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);
  const [sureBlock, setSureBlock] = useState(false);
  const [reporting, setReporting] = useState(false);
  const endRef = useRef(null);
  const msgs = thread?.msgs || [];
  const { markRead } = chat;
  const last = msgs.at(-1)?.id;

  useEffect(() => {
    markRead(peer);
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [peer, last, markRead]);

  async function send(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(false);
    try {
      await chat.send(peer, body);
      setText("");
    } catch {
      setError(true);
    } finally {
      setSending(false);
    }
  }

  async function block() {
    if (!sureBlock) return setSureBlock(true);
    try {
      await chat.block(peer);
      onClose();
    } catch {
      setError(true);
    }
  }

  const time = (iso) => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  return (
    <>
      <div className="near-chat-head">
        <button type="button" className="map-sheet-close" onClick={onBack} aria-label={t("common.back")}>
          <ChevronLeft size={18} />
        </button>
        <Face name={info?.name} avatar={info?.avatar} />
        <b className="grow">{info?.name || t("near.anon")}</b>
        <button type="button" className="near-chat-block" onClick={() => setReporting(true)} aria-label={t("rep.open")} title={t("rep.open")}>
          <Flag size={14} />
        </button>
        <button type="button" className={`near-chat-block ${sureBlock ? "is-sure" : ""}`} onClick={block}>
          <Ban size={14} /> {t(sureBlock ? "near.blockSure" : "near.block")}
        </button>
      </div>
      <section className="bk-chat near-chat-body" aria-label={t("near.chat")}>
        <div className="bk-chat-list" role="log" aria-live="polite">
          {msgs.length === 0 && <div className="bk-chat-empty">{t("near.chatHint")}</div>}
          {msgs.map((m) => (
            <div key={m.id} className={`bk-msg ${m.to_id === peer ? "is-mine" : ""}`}>
              <span className="bk-msg-body">{m.body}</span>
              <span className="bk-msg-time">{time(m.created_at)}</span>
            </div>
          ))}
          <div ref={endRef} />
        </div>
        {error && <div className="form-error">{t("near.chatError")}</div>}
        {!online && <div className="bk-chat-empty">{t("near.offline")}</div>}
        <form className="bk-chat-form" onSubmit={send}>
          <textarea
            className="bk-chat-input"
            rows={1}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) send(e);
            }}
            placeholder={t("chat.placeholder")}
            aria-label={t("chat.placeholder")}
            disabled={!online}
            autoFocus={online}
          />
          <button className="icon-btn bk-chat-send" type="submit" disabled={!online || !text.trim() || sending} aria-label={t("chat.send")}>
            <SendHorizontal size={18} />
          </button>
        </form>
      </section>
      {reporting && <ReportDialog target={{ kind: "nearby", id: peer }} onClose={() => setReporting(false)} />}
    </>
  );
}
