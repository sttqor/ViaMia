import { useMemo, useRef } from "react";
import { motion } from "motion/react";
import { monthShort } from "../i18n";
import { useSettings } from "../settings-context";
import { SPRING } from "../components/shared";
import { monthsOf } from "./months";

// Лента дней на год вперёд: сверху месяцы, нажал — лента сразу на нём.
// value = null — ни один день не выбран (общая дата в брони маршрута, когда у туров разные дни); thumbId — подложка переезжает к выбранному дню
export function DateRow({ dates, value, onChange, dayLabel, label, thumbId }) {
  const { t, lang } = useSettings();
  const row = useRef(null);
  const months = useMemo(() => monthsOf(dates), [dates]);
  const show = (at) => {
    const box = row.current;
    const day = box?.children[at];
    if (day) box.scrollLeft = day.offsetLeft - box.firstElementChild.offsetLeft; // сразу, без езды: до июля — полтораста карточек
  };
  return (
    <div role="group" aria-label={label}>
      <div className="h-scroll month-row" role="group" aria-label={t("booking.months")}>
        {months.map((m) => (
          <button key={m.key} type="button" className={`month-chip ${value?.startsWith(m.key) ? "on" : ""}`} onClick={() => show(m.at)}>
            {monthShort(m.date, lang)}{m.again ? ` ${m.date.getFullYear()}` : ""}
          </button>
        ))}
      </div>
      <div className="h-scroll date-row" ref={row}>
        {dates.map((d, i) => (
          <button key={d.key} type="button" className={`date-chip ${value === d.key ? "on" : ""}`} aria-pressed={value === d.key} onClick={() => onChange(d.key)}>
            {value === d.key && (thumbId ? <motion.span layoutId={thumbId} className="date-thumb" transition={SPRING} /> : <span className="date-thumb" />)}
            <span className="date-label date-day">{dayLabel(d, i)}</span>
            <span className="date-label date-num">{d.date.getDate()}</span>
            <span className="date-label date-day">{monthShort(d.date, lang)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
