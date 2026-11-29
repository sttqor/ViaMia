import { motion } from "motion/react";
import { ChevronLeft } from "lucide-react";
import { useSettings } from "./settings-context";
import { TipPlaces } from "./TipsParts.jsx";
import "./Tips.css";

const EASE_OUT = [0.22, 1, 0.36, 1];

// Экран «Советы»: стол, мечеть, базар — нажми на предмет и прочитай обычай. Больше ничего.
export function TipsScreen({ onBack }) {
  const { t } = useSettings();
  return (
    <motion.div
      className="gyg-scroll screen tips-screen"
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.32, ease: EASE_OUT }}
    >
      <div className="screen-head">
        <button className="icon-btn" onClick={onBack} aria-label={t("common.back")}>
          <ChevronLeft size={20} />
        </button>
        <span className="grow">
          <b>{t("tips.title")}</b>
          <span className="muted t-xs">{t("tips.subtitle")}</span>
        </span>
      </div>
      <div className="screen-body">
        <TipPlaces />
      </div>
    </motion.div>
  );
}
