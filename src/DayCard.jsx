// Готовый день: фото точек, их названия, итог и «Взять этот день». На главной и в «Маршруте».
import { useMemo } from "react";
import { motion } from "motion/react";
import { planRoute } from "./route-plan";
import { useSettings } from "./settings-context";
import { TAP } from "./components/shared";
import "./DayCard.css";

export function DayCard({ day, title, onTake, onOpen }) {
  const { t, loc, plural, fmtDuration } = useSettings();
  const { totalMin } = useMemo(() => planRoute(day), [day]);
  return (
    <article className="day-card">
      <div className="day-head">
        <b>{title}</b>
        <span className="muted t-sm">{plural("pl.stops", day.length)} · {fmtDuration(Math.round(totalMin / 30) * 30)}</span>
      </div>
      <ol className="day-stops">
        {day.map((x) => (
          <li key={x.id}>
            <button type="button" onClick={() => onOpen(x)}>
              <img src={x.image?.replace("/960px-", "/250px-")} alt="" loading="lazy" decoding="async" />
              <span>{loc(x).title}</span>
            </button>
          </li>
        ))}
      </ol>
      <motion.button type="button" className="cta cta-sm" whileTap={TAP} onClick={() => onTake(day)}>{t("day.take")}</motion.button>
    </article>
  );
}
