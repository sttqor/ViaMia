// Маленькие карточки прогулок в ряд: фото, название, время. Главная и «С гидом», пока туров нет.
import { motion } from "motion/react";
import { durationMinutes } from "./i18n";
import { useSettings } from "./settings-context";
import { TAP, inView } from "./components/shared";
import "./DayCard.css";

/** list — [{ tour, km }] из nearestTours (day-plan.js) */
export function MiniCards({ list, onOpen }) {
  const { loc, fmtDuration, fmtDistance } = useSettings();
  return (
    <div className="mini-row h-scroll">
      {list.map(({ tour, km }, i) => (
        <motion.button key={tour.id} type="button" className="mini-card" whileTap={TAP} onClick={() => onOpen(tour)} {...inView(i)}>
          <img src={tour.image?.replace("/960px-", "/500px-")} alt="" loading="lazy" decoding="async" />
          <b>{loc(tour).title}</b>
          <small>{fmtDuration(durationMinutes(tour.duration))}{km != null && ` · ${fmtDistance(km)}`}</small>
        </motion.button>
      ))}
    </div>
  );
}
