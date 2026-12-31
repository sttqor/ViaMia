import { useId } from "react";
import { motion } from "motion/react";
import "./Segmented.css";

// Переключатель в стиле iOS (UISegmentedControl): белый ползунок переезжает с пружиной.
// options: [{ value, label }]
export function Segmented({ options, value, onChange, label }) {
  const id = useId();
  return (
    // layoutScroll — ползунок считается верно и в прокрученной вбок строке
    <motion.div layoutScroll className="seg" role="tablist" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            className={`seg-item ${on ? "is-on" : ""}`}
            onClick={(e) => {
              e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); // выбранная не остаётся обрезанной
              onChange(o.value);
            }}
          >
            {on && (
              <motion.span
                layoutId={`seg-thumb-${id}`}
                className="seg-thumb"
                transition={{ type: "spring", bounce: 0, duration: 0.28 }}
              />
            )}
            <span className="seg-label">{o.label}</span>
          </button>
        );
      })}
    </motion.div>
  );
}
