import { useState } from "react";
import { Bell } from "lucide-react";
import { useSettings } from "./settings-context";
import { useAuth } from "./auth-context";
import { askPushPermission, needsHomeScreen, pushPermission, subscribePush } from "./push";

// «Уведомления о турах» в профиле. Включение по нажатию просит у браузера разрешение на push
// (подписку делает PushSync). Под переключателем — почему push может не приходить.
export function NotifsRow() {
  const { t, lang, notifs, setNotifs } = useSettings();
  const { enabled: authOn, user } = useAuth();
  const [perm, setPerm] = useState(pushPermission);

  async function handleChange(e) {
    const on = e.target.checked;
    setNotifs(on);
    if (!on || perm !== "default") return;
    const next = await askPushPermission();
    setPerm(next);
    // PushSync сработал до ответа на запрос — подписываем сами, не дожидаясь перезапуска
    if (next === "granted") await subscribePush(lang).catch((err) => console.warn("Push не подключился", err));
  }

  // запрет в браузере — тумблер честно выключен и заблокирован, пока не разрешат в настройках сайта
  const blocked = perm === "denied";
  let hint = null;
  if (blocked) hint = t("profile.notifsBlocked");
  else if (notifs) {
    if (perm === "unsupported" && needsHomeScreen()) hint = t("profile.notifsHome");
    else if (authOn && !user && perm !== "unsupported") hint = t("profile.notifsLogin");
  }

  return (
    <>
      <label className="row-btn">
        <span className="row">
          <Bell size={16} color="var(--terracotta)" />
          <span>{t("profile.notifs")}</span>
        </span>
        <input type="checkbox" checked={notifs && !blocked && perm !== "default"} disabled={blocked} onChange={handleChange} className="switch" />
      </label>
      {hint && <div className="muted t-xs notifs-hint">{hint}</div>}
    </>
  );
}
