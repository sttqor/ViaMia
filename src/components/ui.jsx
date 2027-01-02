import { Suspense, lazy, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, Check, Heart, Plus, Star } from "lucide-react";
import { durationMinutes } from "../i18n";
import { pathMatters, pathText } from "../cities";
import { useContent } from "../content-context";
import { useSettings } from "../settings-context";
import { flyToRoute } from "../flyToRoute";
import { CityTravel } from "../CityTravel.jsx";
import { ErrorBoundary } from "../Status.jsx";
import { walkFacts, walkNotes } from "../tour-filter";
import { SPRING, EASE_OUT, TAP, priceText } from "./shared";

// Экран карты — отдельный файл; движок maplibre (~1 МБ) он догружает сам (useMapLibre.js)
const ExploreMapLazy = lazy(() => import("../OshMap").then((m) => ({ default: m.ExploreMap })));
const MiniMapLazy = lazy(() => import("../SmallMaps.jsx").then((m) => ({ default: m.MiniMap })));
// Пока карта грузится — козёл: from — город, чью карту видели последней; onArrive — карта этого города открыта
export function ExploreMap({ from, city, onArrive, start, ...props }) {
  const [drawn, setDrawn] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <ErrorBoundary autoReload="map">
      {!open && <CityTravel from={from} to={city} ready={drawn} onDone={() => (setOpen(true), onArrive(city))} />}
      <Suspense fallback={<div className="map-wrap" />}>
        <ExploreMapLazy {...props} start={start} startSearch={start === "search" && open} onShown={setDrawn} />
      </Suspense>
    </ErrorBoundary>
  );
}
// движок карты грузим, когда до неё почти докрутили
export function MiniMap(props) {
  const [near, setNear] = useState(false);
  return (
    <ErrorBoundary>
      <motion.div onViewportEnter={() => setNear(true)} viewport={{ once: true, margin: "300px" }}>
        <Suspense fallback={<div className="mini-map" />}>
          {near ? <MiniMapLazy {...props} /> : <div className="mini-map" />}
        </Suspense>
      </motion.div>
    </ErrorBoundary>
  );
}

// Сердечко: при добавлении в избранное — короткий «прыжок»
export function SaveHeart({ saved }) {
  return (
    <motion.span
      key={saved ? "on" : "off"}
      className="ico"
      initial={saved ? { scale: 0.5 } : false}
      animate={{ scale: 1 }}
      transition={{ type: "spring", bounce: 0, duration: 0.3 }}
    >
      <Heart size={18} fill={saved ? "var(--terracotta)" : "none"} color={saved ? "var(--terracotta)" : "var(--ink)"} />
    </motion.span>
  );
}

// Плавное раскрытие по высоте (короткие блоки)
export function Reveal({ show, children, ...rest }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          key="reveal"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
          className="reveal"
          {...rest}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Число, которое меняется: старое уходит вверх, новое приходит снизу
export function Ticker({ value }) {
  return (
    <span className="ticker">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={value}
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-100%", opacity: 0 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

// Чипы категорий: тёмная подложка переезжает к выбранному чипу
export function ChipRow({ items, value, onChange, layoutId }) {
  const { loc } = useSettings();
  return (
    <div className="h-scroll">
      {items.map((c) => {
        const on = value === c.id;
        return (
          <button key={c.id} type="button" className={`pill chip ${on ? "is-on" : ""}`} aria-pressed={on} onClick={() => onChange(c.id)}>
            {on && <motion.span layoutId={layoutId} className="chip-thumb" transition={SPRING} />}
            <span className="chip-label"><c.Icon size={14} /> {loc(c).label}</span>
          </button>
        );
      })}
    </div>
  );
}

// время начала тура, если в описании их несколько
// full(время) — на это начало мест нет
export function StartTimes({ times, value, onChange, full = () => false }) {
  const { t } = useSettings();
  return (
    <div className="h-scroll date-row" role="group" aria-label={t("booking.startTime")}>
      {times.map((x) => (
        <button key={x} type="button" className={`date-chip ${value === x ? "on" : ""} ${full(x) ? "off" : ""}`} aria-pressed={value === x} disabled={full(x)} onClick={() => onChange(x)}>
          {value === x && <span className="date-thumb" />}
          <span className="date-label date-num">{x}</span>
        </button>
      ))}
    </div>
  );
}

export function StarRow({ rating }) {
  if (rating == null) return null; // своих отзывов пока нет
  return (
    <span className="row gap-4 t-sm">
      <Star size={14} fill="var(--gold)" color="var(--gold)" />
      <b>{rating.toFixed(1)}</b>
    </span>
  );
}

// Путь тура: «Ош → Алай → Бишкек · Старт: Ош»; тур одного, но не выбранного города — его название; иначе ничего
export function TourPath({ exp }) {
  const { t } = useSettings();
  const { city, cityName } = useContent();
  return pathMatters(exp, city.id) ? <p className="tour-path">{pathText(exp, cityName, t)}</p> : null;
}

export function ExperienceCard({ exp: raw, saved, inRoute, onOpen, onToggleSave, onToggleRoute }) {
  const { t, loc, moneyParts, fmtDuration } = useSettings();
  const exp = loc(raw);
  return (
    <article className="card exp-card">
      <div className="exp-media">
        <img className="cover" src={exp.image} alt="" loading="lazy" onClick={() => onOpen(raw)} />
        {exp.badge && <div className="badge">{exp.badge}</div>}
        <button
          className="save-btn"
          aria-label={saved ? t("common.unsave") : t("common.save")}
          onClick={() => onToggleSave(exp.id)}
        >
          <SaveHeart saved={saved} />
        </button>
      </div>
      <div className="exp-body">
        <div className="kicker">
          {[fmtDuration(durationMinutes(exp.duration)), ...walkNotes(raw, t)].join(" · ")}
        </div>
        <button className="exp-title" onClick={() => onOpen(raw)}>
          {exp.title}
        </button>
        <TourPath exp={raw} />
        {exp.selfGuided ? null : exp.agencyName ? (
          <span className={`exp-org ${raw.agencyVerified ? "is-verified" : ""}`}>
            {raw.agencyVerified && <BadgeCheck size={14} aria-label={t("label.verified")} />}
            {raw.agencyVerified ? `${t("label.verified")} · ${exp.agencyName}` : exp.agencyName}
          </span>
        ) : (
          <StarRow rating={exp.rating} />
        )}
      </div>
      {/* отрывная линия, как у билета: бронь в приложении и есть билет */}
      <div className="exp-perf" aria-hidden />
      <div className="exp-stub">
        <div className="exp-price">
          {exp.selfGuided ? (
            <b className={walkFacts(raw).paid ? "t-md" : undefined}>{priceText(exp, t)}</b>
          ) : exp.price == null ? (
            <b className="t-md">{t("price.request")}</b>
          ) : (
            <>
              <span className="muted t-xs">{t("common.from")}</span>
              <b>{moneyParts(exp.price)[0]}</b>
              {moneyParts(exp.price)[1] && <span className="muted t-xs">{moneyParts(exp.price)[1]}</span>}
            </>
          )}
        </div>
        <motion.button
          className={`icon-btn exp-route ${inRoute ? "on" : ""}`}
          whileTap={TAP}
          aria-label={inRoute ? t("card.inRoute") : t("card.addRoute")}
          aria-pressed={inRoute}
          onClick={(e) => {
            if (!inRoute) flyToRoute({ from: e.currentTarget, image: exp.image });
            onToggleRoute(raw);
          }}
        >
          {inRoute ? <Check size={18} /> : <Plus size={18} />}
        </motion.button>
        <motion.button className="cta cta-sm" whileTap={TAP} onClick={() => onOpen(raw)}>
          {t("common.details")}
        </motion.button>
      </div>
    </article>
  );
}
