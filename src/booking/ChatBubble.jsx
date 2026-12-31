// Одно сообщение в чате: пузырь, ответ-цитата, реакции, галочки. Меню — по долгому нажатию, правому клику или «⋯».
import { useRef } from "react";
import { AlertCircle, Check, CheckCheck, Clock, MapPin, MoreHorizontal } from "lucide-react";
import { useSettings } from "../settings-context";
import { twoGisPlace } from "../twogis";
import { foreignScript, pointOf } from "./chat-extras";
import { tickOf } from "./chat-state";

const HOLD_MS = 450;
const MOVE_PX = 8;
const TICKS = { sending: Clock, failed: AlertCircle, sent: Check, read: CheckCheck };

export function ChatBubble({ m, mine, side, who, quote, userId, readState, time, flash, tr, onMenu, onReact, onRetry, onJump, onTranslate }) {
  const { t, lang } = useSettings();
  const timer = useRef(null);
  const start = useRef(null);
  const deleted = Boolean(m.deleted_at);
  const canMenu = !m.tmp && !m.failed && !deleted;
  const point = deleted ? null : pointOf(m.body);
  const translated = tr?.of === m.body ? tr : null; // текст исправили — старый перевод не показываем
  const canTranslate = !mine && !deleted && !point && (translated || foreignScript(m.body, lang));
  const Tick = mine ? TICKS[tickOf(m, side, readState)] : null;
  const reactions = Object.entries(m.reactions || {}).filter(([, ids]) => ids.length);

  const stop = () => {
    clearTimeout(timer.current);
    timer.current = null;
  };
  const down = (e) => {
    if (!canMenu || e.pointerType === "mouse") return;
    start.current = { x: e.clientX, y: e.clientY };
    timer.current = setTimeout(() => onMenu(m), HOLD_MS);
  };
  const move = (e) => {
    const s = start.current;
    if (timer.current && s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_PX) stop();
  };
  const context = (e) => {
    if (!canMenu) return;
    e.preventDefault();
    stop();
    onMenu(m);
  };

  return (
    <div className={`cs-row ${mine ? "is-mine" : ""} ${flash ? "is-flash" : ""}`} data-msg={m.id}>
      <div className="cs-col">
        <div
          className="cs-bubble"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={stop}
          onPointerCancel={stop}
          onPointerLeave={stop}
          onContextMenu={context}
        >
          {!mine && <span className="cs-who">{who}</span>}
          {quote && (
            <button type="button" className="cs-quote" onClick={() => onJump(m.reply_to)}>
              <b>{quote.who}</b>
              <span>{quote.text}</span>
            </button>
          )}
          {deleted ? <span className="cs-body is-deleted">{t("chat.deleted")}</span> : point ? (
            <a className="cs-point" href={twoGisPlace(point.lat, point.lng)} target="_blank" rel="noreferrer"><MapPin size={16} /> {t("chat.pointOpen")}</a>
          ) : <span className="cs-body">{m.body}</span>}
          {translated?.text && <span className="cs-body cs-translated" lang={lang}>{translated.text}</span>}
          {translated?.error && <span className="cs-translated" role="alert">{t(translated.error)}</span>}
          {canTranslate && (
            <button type="button" className="cs-tr" disabled={translated?.busy} onClick={() => onTranslate(m)}>
              {t(translated?.busy ? "chat.trBusy" : translated?.text ? "chat.trHide" : "chat.trShow")}
            </button>
          )}
          <span className="cs-meta">
            {m.edited_at && !deleted && <span>{t("chat.edited")}</span>}
            <span>{time(m.created_at)}</span>
            {Tick && <Tick size={14} className={`cs-tick is-${tickOf(m, side, readState)}`} aria-hidden="true" />}
          </span>
          {canMenu && (
            <button type="button" className="cs-more" aria-label={t("chat.menu")} onClick={() => onMenu(m)}>
              <MoreHorizontal size={16} />
            </button>
          )}
        </div>
        {m.failed && (
          <button type="button" className="cs-failed" onClick={() => onRetry(m)}>
            {t("chat.retry")}
          </button>
        )}
        {reactions.length > 0 && (
          <div className="cs-reacts">
            {reactions.map(([emoji, ids]) => (
              <button key={emoji} type="button" className={`cs-react ${ids.includes(userId) ? "is-mine" : ""}`} onClick={() => onReact(m.id, emoji)}>
                {emoji}
                {ids.length > 1 && <span>{ids.length}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
