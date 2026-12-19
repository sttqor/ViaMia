import { Suspense, lazy, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, Check, Heart, Plus, Star } from "lucide-react";
import { durationMinutes } from "../i18n";
import { useSettings } from "../settings-context";
import { flyToRoute } from "../flyToRoute";
import { Segmented } from "../Segmented";
import { ErrorBoundary, Loader } from "../Status.jsx";
import { SPRING, EASE_OUT, TAP } from "./shared";

// Карта (maplibre, ~1 МБ) грузится отдельным файлом — только когда её открыли
const ExploreMapLazy = lazy(() => import("../OshMap").then((m) => ({ default: m.ExploreMap })));
const MiniMapLazy = lazy(() => import("../OshMap").then((m) => ({ default: m.MiniMap })));
export function ExploreMap(props) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<div className="map-wrap"><Loader /></div>}>
        <ExploreMapLazy {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}
export function MiniMap(props) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<div className="mini-map" />}>
        <MiniMapLazy {...props} />
      </Suspense>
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

// Переключатель режима «сам | с гидом» — только во вкладке «Туры»
export function ModeSwitch() {
  const { t, travelMode, setTravelMode } = useSettings();
  return (
    <Segmented
      label={t("mode.label")}
      value={travelMode}
      onChange={setTravelMode}
      options={[
        { value: "self", label: t("mode.self") },
        { value: "guided", label: t("mode.guided") },
      ]}
    />
  );
}

// Заголовок, который перетекает: старый уменьшается и тает, новый вырастает на его месте
export function MorphTitle({ id, children }) {
  return (
    <div className="morph-title">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.h1
          key={id}
          className="page-title letter-title"
          initial={{ opacity: 0, scale: 0.7, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.7, y: -14 }}
          transition={SPRING}
        >
          {children}
        </motion.h1>
      </AnimatePresence>
    </div>
  );
}

// Содержимое режима «сам | с гидом»: при переключении въезжает со стороны нажатой вкладки
export function ModeSlide({ mode, children }) {
  const [was, setWas] = useState(mode);
  const [moved, setMoved] = useState(false);
  if (was !== mode) {
    setWas(mode);
    setMoved(true);
  }
  return (
    <motion.div key={mode} initial={moved ? { opacity: 0, x: mode === "guided" ? 32 : -32 } : false} animate={{ opacity: 1, x: 0 }} transition={SPRING}>
      {children}
    </motion.div>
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
export function StartTimes({ times, value, onChange }) {
  const { t } = useSettings();
  return (
    <div className="h-scroll date-row" role="group" aria-label={t("booking.startTime")}>
      {times.map((x) => (
        <button key={x} type="button" className={`date-chip ${value === x ? "on" : ""}`} aria-pressed={value === x} onClick={() => onChange(x)}>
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
          {fmtDuration(durationMinutes(exp.duration))}
        </div>
        <button className="exp-title" onClick={() => onOpen(raw)}>
          {exp.title}
        </button>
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
            <b>{t("price.free")}</b>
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
