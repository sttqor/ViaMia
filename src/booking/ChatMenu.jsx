// Меню сообщения поверх размытого фона: реакции и действия.
import { useEffect } from "react";
import { Copy, Flag, Languages, Pencil, Reply, Trash2 } from "lucide-react";
import { useSettings } from "../settings-context";
import { myReaction, REACTIONS } from "./chat-state";

export function ChatMenu({ m, mine, userId, onClose, onReact, onReply, onEdit, onCopy, onDelete, onReport, onTranslate }) {
  const { t } = useSettings();
  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const mineReact = myReaction(m.reactions, userId);
  const act = (fn) => () => {
    onClose();
    fn(m);
  };

  return (
    <div className="cs-menu-back" onClick={onClose} role="presentation">
      <div className="cs-menu" role="menu" aria-label={t("chat.menu")} onClick={(e) => e.stopPropagation()}>
        <div className="cs-menu-reacts">
          {REACTIONS.map((e) => (
            <button key={e} type="button" className={e === mineReact ? "is-mine" : ""} onClick={act(() => onReact(m.id, e))}>
              {e}
            </button>
          ))}
        </div>
        <div className="cs-menu-list">
          <button type="button" role="menuitem" onClick={act(onReply)}><Reply size={18} /> {t("chat.reply")}</button>
          {mine && <button type="button" role="menuitem" onClick={act(onEdit)}><Pencil size={18} /> {t("chat.edit")}</button>}
          {!mine && <button type="button" role="menuitem" onClick={act(onTranslate)}><Languages size={18} /> {t("chat.trShow")}</button>}
          <button type="button" role="menuitem" onClick={act(onCopy)}><Copy size={18} /> {t("chat.copy")}</button>
          {mine && <button type="button" role="menuitem" className="is-danger" onClick={act(onDelete)}><Trash2 size={18} /> {t("chat.delete")}</button>}
          {!mine && <button type="button" role="menuitem" className="is-danger" onClick={act(onReport)}><Flag size={18} /> {t("rep.open")}</button>}
        </div>
      </div>
    </div>
  );
}
