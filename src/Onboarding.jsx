import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Briefcase, Compass } from "lucide-react";
import { useSettings } from "./settings-context";

const SPRING = { type: "spring", bounce: 0, duration: 0.32 };
const EASE_OUT = [0.22, 1, 0.36, 1];

// Первый экран: «вы турист?» → приложение без входа, «вы турагентство?» → вход в кабинет (как mobile/lib/Onboarding.js).
// Сначала появляется заголовок, потом карточки по очереди. Выбранная чуть
// увеличивается, вторая гаснет, и только после этого открывается главная.
export function Onboarding({ onPick }) {
  const { t } = useSettings();
  const [picked, setPicked] = useState(null);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  const options = [
    { id: "tourist", Icon: Compass, title: t("onb.touristTitle"), text: t("onb.touristText") },
    { id: "agency", Icon: Briefcase, title: t("onb.agencyTitle"), text: t("onb.agencyText") },
  ];

  function pick(id) {
    if (picked) return;
    setPicked(id);
    timer.current = setTimeout(() => onPick(id), 280);
  }

  return (
    <div className="onb">
      <motion.div
        className="onb-head"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
      >
        <span className="onb-kicker">{t("onb.kicker")}</span>
        <h1>{t("onb.roleTitle")}</h1>
      </motion.div>

      <div className="onb-cards" role="radiogroup" aria-label={t("mode.label")}>
        {options.map((o, i) => {
          const isPicked = picked === o.id;
          const target = !picked
            ? { opacity: 1, y: 0, scale: 1 }
            : isPicked
              ? { opacity: 1, y: 0, scale: 1.02 }
              : { opacity: 0.35, y: 0, scale: 1 };
          return (
            <motion.button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={isPicked}
              className={`onb-card ${isPicked ? "is-on" : ""}`}
              initial={{ opacity: 0, y: 16 }}
              animate={target}
              transition={picked ? SPRING : { ...SPRING, delay: 0.14 + i * 0.06 }}
              whileTap={picked ? undefined : { scale: 0.97 }}
              onClick={() => pick(o.id)}
            >
              <span className="onb-icon"><o.Icon size={24} /></span>
              <span className="onb-card-title">{o.title}</span>
              <span className="onb-card-text">{o.text}</span>
            </motion.button>
          );
        })}
      </div>
      {/* переустановили приложение: вход вернёт избранное, маршрут и брони */}
      <button type="button" className="text-btn onb-login" onClick={() => pick("login")}>{t("onb.haveAccount")}</button>
    </div>
  );
}
