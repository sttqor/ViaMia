import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ChevronUp, Clock, Compass, MapPin, MoreHorizontal, Route as RouteIcon, Share2, Trash2 } from "lucide-react";
import { planRoute } from "../route-plan";
import { readyDays } from "../day-plan";
import { DayCard } from "../DayCard.jsx";
import { TakeDay } from "../TakeDay.jsx";
import { closedNote } from "../walk-hours";
import { dayUrl } from "../place-card";
import { trackUse } from "../track";
import { useShareLink } from "../useShareLink";
import { bookableInRoute } from "../guided-route";
import { useContent } from "../content-context";
import { useSettings } from "../settings-context";
import { ErrorView, Loader } from "../Status.jsx";
import { SPRING, EASE_OUT, TAP } from "../components/shared";
import { Reveal, Ticker } from "../components/ui.jsx";
import { ModeHead, ModeScreen, ModeTitle } from "../components/ModeScreen.jsx";
import { GuidedRouteView } from "./GuidedRouteView.jsx";

// 2. МАРШРУТ: ЧИСТЫЙ ПЛАНИРОВЩИК (БЕЗ ВЫБОРА МЕСТ СНИЗУ)
// Меню «…» у точки маршрута: выше / ниже / убрать.
// Одна кнопка вместо трёх — карточка не перегружена, цель нажатия 44px.
function PlaceMenu({ open, onToggle, onClose, canUp, canDown, onUp, onDown, onRemove }) {
  const { t } = useSettings();
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const act = (fn) => () => {
    fn();
    onClose();
  };

  return (
    <div className="place-menu" ref={ref}>
      <button className="icon-btn icon-btn-ghost" aria-label={t("route.more")} aria-expanded={open} aria-haspopup="menu" onClick={onToggle}>
        <MoreHorizontal size={18} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="place-menu-list"
            role="menu"
            initial={{ opacity: 0, scale: 0.92, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.15, ease: EASE_OUT }}
          >
            <button role="menuitem" disabled={!canUp} onClick={act(onUp)}>
              <ChevronUp size={16} /> {t("route.up")}
            </button>
            <button role="menuitem" disabled={!canDown} onClick={act(onDown)}>
              <ChevronDown size={16} /> {t("route.down")}
            </button>
            <button role="menuitem" className="is-danger" onClick={act(onRemove)}>
              <Trash2 size={16} /> {t("route.remove")}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// onNavigate(stops) — открыть маршрут дня на карте приложения (не во внешних картах)
// linkedDay — день по ссылке, сверху, пока его не взяли
export function RouteView({ items, setItems, linkedDay, onTakeDay, onGoToTours, onNavigate, bookings, onBookAll, onOpenTicket, onOpenChat, onOpenExp, onNavigateTo }) {
  const { t, plural, loc, fmtDuration, fmtDistance, travelMode } = useSettings();
  const [expandedId, setExpandedId] = useState(null);
  const [menuId, setMenuId] = useState(null);
  const { city, cityTours, selfTours, toursStatus, reload } = useContent();
  const [copied, share] = useShareLink();
  // готовые дни; тот, что уже весь в маршруте, не предлагаем
  const days = useMemo(() => readyDays(selfTours), [selfTours]);
  const taken = (day) => day.every((x) => items.some((r) => r.id === x.id));
  const offer = days.map((day, i) => ({ day, n: i + 1 })).filter(({ day }) => !taken(day));
  const noTours = bookings.length === 0 && !cityTours.some((x) => !x.selfGuided); // «Скоро» — только когда каталог ответил
  // туры маршрута без брони, которые можно забронировать здесь: 2 и больше — одна кнопка на все
  const toBook = bookableInRoute(bookings, items).length;

  const { legs, totalKm, totalMin, mins, times } = useMemo(() => planRoute(items), [items]);

  const byCar = legs.some((x) => x.car);

  const moveItem = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [it] = copy.splice(index, 1);
    copy.splice(target, 0, it);
    setItems(copy);
  };

  const removeItem = (id) => {
    setItems(items.filter((x) => x.id !== id));
  };

  const isGuided = travelMode === "guided";
  const shareDay = () => {
    trackUse("share", city.id, "day");
    share(items.map((x) => loc(x).title).join(" → "), dayUrl(items.map((x) => x.id)));
  };
  const self = (
    <>
      {!taken(linkedDay) && (
        <div className="section-pad">
          <DayCard day={linkedDay} title={t("day.linked")} onTake={onTakeDay} onOpen={onOpenExp} />
        </div>
      )}
      <div className="section-pad">
        <div className="route-stats-pill">
          <div className="route-stat">
            <div className="route-stat-value">
              <MapPin size={16} color="var(--terracotta)" />
              <Ticker value={items.length === 0 ? t("unit.km", { n: 0 }) : fmtDistance(totalKm)} />
            </div>
            <span className="route-stat-label">{t(byCar ? "route.way" : "route.walk")}</span>
          </div>
          <div className="route-stat-divider" />
          <div className="route-stat">
            <div className="route-stat-value">
              <Clock size={16} color="var(--terracotta)" />
              <Ticker value={fmtDuration(items.length === 0 ? 0 : totalMin)} />
            </div>
            <span className="route-stat-label">{t("route.time")}</span>
          </div>
          <div className="route-stat-divider" />
          <div className="route-stat">
            <div className="route-stat-value">
              <RouteIcon size={16} color="var(--terracotta)" />
              <Ticker value={items.length} />
            </div>
            <span className="route-stat-label">{t("route.points")}</span>
          </div>
        </div>
      </div>

      <div className="section-pad-bottom">
        <div className="row between mb-12">
          <b className="t-lg">{t("route.listTitle")}</b>
          <button className="text-btn" onClick={onGoToTours}>
            {t("route.addPlace")}
          </button>
        </div>

        {items.length === 0 ? (
          <motion.div
            className="card ornament-accent empty-state"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
          >
            <motion.span
              className="ico"
              initial={{ rotate: -90, scale: 0.6 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: "spring", bounce: 0, duration: 0.32, delay: 0.1 }}
            >
              <Compass size={40} color="var(--terracotta)" />
            </motion.span>
            <h3>{t("route.emptyTitle")}</h3>
            <p className="muted">{t("route.emptyText")}</p>
            <motion.button className="cta" whileTap={TAP} onClick={onGoToTours}>{t("route.goTours")}</motion.button>
          </motion.div>
        ) : (
          <>
            <div className="route-timeline">
              <AnimatePresence initial={false} mode="popLayout">
              {items.map((raw, idx) => {
                const item = loc(raw);
                const isOpen = expandedId === item.id;
                const leg = legs[idx];
                const closed = closedNote(raw, mins[idx], t);
                return (
                  <motion.div
                    key={item.id}
                    layout
                    className={`route-timeline-row ${menuId === item.id ? "is-menu-open" : ""}`}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={SPRING}
                  >
                    <div className="route-timeline-rail">
                      <span className="route-timeline-time">{times[idx]}</span>
                      <span className="route-timeline-dot" />
                      {idx < items.length - 1 && <span className="route-timeline-line" />}
                    </div>

                    <div className="card route-place-card">
                      {idx > 0 && <div className="route-leg">{t(leg.car ? "route.legCar" : "route.leg", { dist: fmtDistance(leg.km) })}</div>}
                      <div className="route-place-row">
                        <img src={item.image?.replace("/960px-", "/250px-")} alt="" loading="lazy" decoding="async" className="route-place-thumb" />
                        <div className="route-place-info">
                          <div className="route-place-title">{item.title}</div>
                          <div className="route-place-meta">
                            {item.type} · {item.place}
                          </div>
                          {closed && <div className="route-closed">{closed}</div>}
                          <Reveal show={isOpen}>
                            <p className="route-place-desc">{item.description}</p>
                          </Reveal>
                          <button className="route-link" onClick={() => setExpandedId(isOpen ? null : item.id)}>
                            {isOpen ? t("route.hide") : t("common.details")}
                          </button>
                        </div>
                        <PlaceMenu
                          open={menuId === item.id}
                          onToggle={() => setMenuId(menuId === item.id ? null : item.id)}
                          onClose={() => setMenuId(null)}
                          canUp={idx > 0}
                          canDown={idx < items.length - 1}
                          onUp={() => moveItem(idx, -1)}
                          onDown={() => moveItem(idx, 1)}
                          onRemove={() => removeItem(item.id)}
                        />
                      </div>
                    </div>
                  </motion.div>
                );
              })}
              </AnimatePresence>
            </div>
            <motion.button
              layout="position"
              className="cta mt-16"
              whileTap={TAP}
              onClick={() =>
                onNavigate(
                  items
                    .filter((i) => i.lat != null && i.lng != null)
                    .map((i) => ({ lng: i.lng, lat: i.lat, label: loc(i).title })),
                )
              }
            >
              {t("route.navigate", { stops: plural("pl.stops", items.length) })}
            </motion.button>
            <TakeDay items={items} />
            {items.length > 1 && (
              <motion.button layout="position" className="cta ghost mt-12" whileTap={TAP} onClick={shareDay}>
                <Share2 size={16} /> {t(copied ? "map.poi.copied" : "day.share")}
              </motion.button>
            )}
            {toBook > 1 && (
              <motion.button layout="position" className="cta ghost mt-12" whileTap={TAP} onClick={onBookAll}>
                {t("ba.open", { n: toBook })}
              </motion.button>
            )}
          </>
        )}
        {offer.length > 0 && (
          <section className="day-offer">
            <b className="t-lg">{t("route.ready")}</b>
            <p className="muted t-sm">{t("day.sub")}</p>
            {offer.map(({ day, n }) => (
              <DayCard key={n} day={day} title={t("day.n", { n })} onTake={onTakeDay} onOpen={onOpenExp} />
            ))}
          </section>
        )}
      </div>
    </>
  );

  // с гидом дорогу знает гид: вместо своего маршрута с картой — поездки
  return (
    <ModeScreen
      head={(p) => (
        <>
          <ModeTitle p={p} />
          <div className="page-head mode-heads">
            <ModeHead p={p} i={0} active={!isGuided}>
              <h2 className="page-title">{t("route.title")}</h2>
              {items.length === 0 && <p className="muted">{t("route.subtitle")}</p>}
            </ModeHead>
            <ModeHead p={p} i={1} active={isGuided}>
              <h2 className="page-title">{t("gr.title")}</h2>
            </ModeHead>
          </div>
        </>
      )}
      self={self}
      guided={noTours && toursStatus === "loading" ? <Loader /> : noTours && toursStatus === "error" ? <ErrorView onRetry={reload} /> :
        <GuidedRouteView
          bookings={bookings}
          routeItems={items}
          onBookAll={toBook > 1 ? onBookAll : null}
          onOpenTicket={onOpenTicket}
          onOpenChat={onOpenChat}
          onOpenExp={onOpenExp}
          onGoToTours={onGoToTours}
          onNavigate={onNavigateTo}
        />
      }
    />
  );
}
