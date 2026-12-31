import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Heart, Map as MapIcon, Route as RouteIcon, Search, Undo2, X } from "lucide-react";
import { CATEGORIES } from "../data";
import { usePlaces } from "../places";
import { CAT } from "../mapStyle";
import { placeName, savedPlaceId, savedPlaces } from "../place-card";
import { useContent } from "../content-context";
import { useSettings } from "../settings-context";
import { flyToRoute } from "../flyToRoute";
import { Toast } from "../Toast";
import { SPRING, EASE_OUT, SCREEN_IN, TAP, priceText } from "../components/shared";
import { Ticker, ChipRow, ExperienceCard } from "../components/ui.jsx";

// число и список — из одного места: сохранённое в закрытых городах не считаем, раз его не видно
function useSaved(saved) {
  const { allTours, cities } = useContent();
  return { items: allTours.filter((e) => saved.has(e.id)), places: savedPlaces(saved, usePlaces(cities)) };
}

// вкладка «Избранное» в профиле
export function SavedPanel({ saved, onOpen, onOpenList }) {
  const { t, loc, money } = useSettings();
  const { items, places } = useSaved(saved);
  const savedN = items.length + places.length;
  return (
    <>
      <motion.button className="row-btn saved-open" whileTap={{ scale: 0.98 }} onClick={onOpenList}>
        <span className="row">
          <Heart size={16} color="var(--terracotta)" />
          <b>{t("profile.saved", { n: savedN })}</b>
        </span>
        {savedN > 0 && (
          <span className="row gap-4 saved-open-all">
            {t("saved.all")}
            <ChevronRight size={18} />
          </span>
        )}
      </motion.button>
      {savedN === 0 ? (
        <div className="muted">{t("profile.noSaved")}</div>
      ) : (
        <div className="h-scroll saved-scroll">
          {items.map((raw) => {
            const exp = loc(raw);
            return (
              <button key={exp.id} className="saved-card" onClick={() => onOpen(raw)}>
                <img src={exp.image} alt="" loading="lazy" decoding="async" />
                <span className="saved-card-body">
                  <span className="saved-card-title">{exp.title}</span>
                  <span className="muted t-xs">{priceText(exp, t, money)}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

// ИЗБРАННОЕ: отдельный экран из профиля, устроен как вкладка «Туры»
export function SavedView({ saved, routeItems, onBack, onOpen, onToggleSave, onToggleRoute, onGoToTours, onOpenPlace, onMap }) {
  const { t, loc, lang, plural } = useSettings();
  const { items, places } = useSaved(saved);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [undoId, setUndoId] = useState(null);
  const hideUndo = useCallback(() => setUndoId(null), []);

  const cats = CATEGORIES.filter((c) => c.id === "all" || items.some((x) => x.category === c.id));
  const activeCat = cats.some((c) => c.id === category) ? category : "all";
  const q = query.trim().toLowerCase();
  const filtered = items.filter((raw) => {
    if (activeCat !== "all" && raw.category !== activeCat) return false;
    if (!q) return true;
    const e = loc(raw);
    return `${e.title} ${e.place} ${e.type} ${raw.title} ${raw.place} ${raw.agencyName || ""}`.toLowerCase().includes(q);
  });
  const notInRoute = items.filter((e) => !routeItems.some((r) => r.id === e.id));

  const remove = (id) => {
    onToggleSave(id);
    setUndoId(id);
  };

  return (
    <motion.div className="gyg-scroll screen saved-screen" {...SCREEN_IN}>
      <div className="screen-head">
        <button className="icon-btn" onClick={onBack} aria-label={t("common.back")}>
          <ChevronLeft size={20} />
        </button>
        <span className="grow">
          <b>{t("saved.title")}</b>
          <span className="muted t-xs">
            <Ticker value={plural("pl.places", items.length + places.length)} />
          </span>
        </span>
      </div>
      {items.length + places.length > 0 && (
        <div className="saved-acts">
          <motion.button className="cta ghost" whileTap={TAP} onClick={onMap}>
            <MapIcon size={16} /> {t("tours.onMap")}
          </motion.button>
          {notInRoute.length > 0 && (
            <motion.button
              className="cta ghost"
              whileTap={TAP}
              onClick={(e) => {
                const from = e.currentTarget;
                notInRoute.slice(0, 4).forEach((x, i) => flyToRoute({ from, image: x.image, delay: i * 0.08 }));
                notInRoute.forEach(onToggleRoute);
              }}
            >
              <RouteIcon size={16} /> {t("saved.allToRoute")}
            </motion.button>
          )}
        </div>
      )}

      {places.length > 0 && (
        <section className="saved-places">
          <h3>{t("saved.places")}</h3>
          {places.map((p) => {
            const { Icon, color } = CAT[p.cat];
            return (
              <div key={p.id} className="saved-place card">
                <button type="button" className="saved-place-open" onClick={() => onOpenPlace(p)}>
                  <span className="saved-place-icon" style={{ background: color }}>
                    <Icon size={16} color="#fff" />
                  </span>
                  <span>
                    <b>{placeName(p, lang) || t("map.poi.noName")}</b>
                    <small className="muted">{p.addr || t(`map.cat.${p.cat}`)}</small>
                  </span>
                </button>
                <button type="button" className="icon-btn" onClick={() => remove(savedPlaceId(p))} aria-label={t("common.unsave")}>
                  <X size={18} />
                </button>
              </div>
            );
          })}
        </section>
      )}

      {items.length === 0 && places.length > 0 ? null : items.length === 0 ? (
        <motion.div
          className="saved-empty"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_OUT }}
        >
          <motion.span
            className="saved-empty-heart"
            animate={{ scale: [1, 1.12, 1] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          >
            <Heart size={34} />
          </motion.span>
          <h3>{t("saved.emptyTitle")}</h3>
          <p className="muted">{t("saved.emptyText")}</p>
          <button className="cta" onClick={onGoToTours}>
            {t("profile.seeTours")}
          </button>
        </motion.div>
      ) : (
        <>
          <div className="tours-search saved-search">
            <div className="search">
              <Search size={18} color="var(--muted-2)" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("saved.search")} />
            </div>
          </div>
          {cats.length > 2 && (
            <div className="mt-12">
              <ChipRow items={cats} value={activeCat} onChange={setCategory} layoutId="saved-pill" />
            </div>
          )}
          <motion.div layout className="tours-list saved-list">
            <AnimatePresence mode="popLayout">
              {filtered.map((exp, index) => (
                <motion.div
                  key={exp.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.35, delay: Math.min(index, 6) * 0.03, ease: EASE_OUT } }}
                  exit={{ opacity: 0, x: -60, scale: 0.94, transition: { duration: 0.25, ease: "easeIn" } }}
                  transition={{ layout: SPRING }}
                >
                  <ExperienceCard
                    exp={exp}
                    saved
                    inRoute={routeItems.some((r) => r.id === exp.id)}
                    onOpen={onOpen}
                    onToggleSave={remove}
                    onToggleRoute={onToggleRoute}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
            {filtered.length === 0 && (
              <div className="card empty">
                <Search size={32} color="var(--indigo)" />
                <b>{t("tours.emptyTitle")}</b>
                <span>{t("tours.emptyText")}</span>
              </div>
            )}
          </motion.div>
        </>
      )}

      <Toast show={!!undoId} onHide={hideUndo} ms={3500}>
        <span className="toast-row">
          {t("saved.removed")}
          <button
            className="toast-undo"
            onClick={() => {
              onToggleSave(undoId);
              setUndoId(null);
            }}
          >
            <Undo2 size={14} /> {t("saved.undo")}
          </button>
        </span>
      </Toast>
    </motion.div>
  );
}
