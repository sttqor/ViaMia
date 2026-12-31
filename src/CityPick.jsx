// Город: первый экран нового человека и переключатель в шапках (главная, карта, туры, маршрут).
// Пока открыт один город, ни того, ни другого не видно.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, LocateFixed, MapPin, X } from "lucide-react";
import { soonCities } from "./cities";
import { SPRING, EASE_OUT } from "./components/shared";
import { getPosition } from "./routing";
import { useContent } from "./content-context";
import { useSettings } from "./settings-context";
import { useBackClose } from "./useBackClose.js";
import "./CityPick.css";

export function CityScreen({ onPick }) {
  const { t } = useSettings();
  const { cities, allCities, cityName } = useContent();
  const [near, setNear] = useState(null);
  const [state, setState] = useState(null); // null | "busy" | "failed"

  // GPS только подсказывает ближайший город, выбирает человек
  async function locate() {
    setState("busy");
    const me = await getPosition();
    // границы областей грузим только по этой кнопке; не загрузились — так же, как «не узнали, где вы»
    const mod = me && (await import("./nearest-city").catch(() => null));
    setNear(mod ? mod.nearestCity(cities, me).id : null);
    setState(mod ? null : "failed");
  }

  return (
    <div className="onb">
      <motion.div className="onb-head" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_OUT }}>
        <span className="onb-kicker">{t("onb.kicker")}</span>
        <h1>{t("city.pick")}</h1>
      </motion.div>
      <div className="onb-cards">
        {cities.map((c, i) => (
          <motion.button
            key={c.id}
            type="button"
            className={`onb-card city-card ${near === c.id ? "is-on" : ""}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.14 + i * 0.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onPick(c.id)}
          >
            <span className="onb-icon"><MapPin size={24} /></span>
            <span className="onb-card-title">{cityName(c.id)}</span>
            {near === c.id && <span className="onb-card-text">{t("city.nearest")}</span>}
          </motion.button>
        ))}
        {soonCities(allCities).map((c) => (
          <button key={c.id} type="button" className="onb-card city-card is-soon" disabled>
            <span className="onb-icon"><MapPin size={24} /></span>
            <span className="onb-card-title">{cityName(c.id)}</span>
            <span className="onb-card-text">{t("profile.soon")}</span>
          </button>
        ))}
      </div>
      <button type="button" className="text-btn onb-login city-locate" onClick={locate} disabled={state === "busy"} aria-busy={state === "busy"}>
        <LocateFixed size={16} /> {t("city.locate")}
      </button>
      <p className="muted t-sm city-note" role="status">{state === "failed" && t("city.noGeo")}</p>
    </div>
  );
}

// название города с галочкой вниз; открывает список. Один город — ничего (или fallback)
export function CityButton({ className = "city-chip", fallback = null }) {
  const { t, setCity } = useSettings();
  const { city, cities, allCities, cityName } = useContent();
  const [open, setOpen] = useState(false);
  const close = useBackClose(open, () => setOpen(false));
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  if (cities.length < 2) return fallback;
  const pick = (id) => {
    close();
    setCity(id);
  };
  const long = cityName(city.id).length > 8 ? " is-long" : ""; // «Джалал-Абад» рядом с погодой — в одну строку
  return (
    <>
      <button type="button" className={className + long} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={t("city.label", { city: cityName(city.id) })}>
        <span>{cityName(city.id)}</span>
        <ChevronDown size={className === "city-chip" ? 16 : 24} aria-hidden />
      </button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div className="sos-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
              <motion.div
                className="sos-sheet"
                role="dialog"
                aria-modal="true"
                aria-label={t("city.pick")}
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={SPRING}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="sos-head">
                  <b>{t("city.pick")}</b>
                  <button type="button" className="icon-btn" onClick={close} aria-label={t("facts.close")}>
                    <X size={18} />
                  </button>
                </div>
                {cities.map((c) => (
                  <button key={c.id} type="button" className="city-row" aria-current={c.id === city.id || undefined} onClick={() => pick(c.id)}>
                    <span>{cityName(c.id)}</span>
                    {c.id === city.id && <Check size={18} color="var(--terracotta)" aria-hidden />}
                  </button>
                ))}
                {soonCities(allCities).map((c) => (
                  <button key={c.id} type="button" className="city-row is-soon" disabled>
                    <span>{cityName(c.id)}</span>
                    <small>{t("profile.soon")}</small>
                  </button>
                ))}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
