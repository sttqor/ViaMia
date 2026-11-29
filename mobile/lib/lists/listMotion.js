import { withTiming, LinearTransition } from "react-native-reanimated";
import { EASE_IN, SPRING_EASE } from "../motion";

// layout: { type:"spring", bounce:0, duration:0.32 } из src/components/shared.js
export const listLayout = LinearTransition.duration(320).easing(SPRING_EASE);

const OUT = { duration: 250, easing: EASE_IN };
// уход карточки: opacity 0, x -60, scale .94 за 250 мс (exit в SavedView.jsx)
export const rowExit = () => {
  "worklet";
  return {
    initialValues: { opacity: 1, transform: [{ translateX: 0 }, { scale: 1 }] },
    animations: { opacity: withTiming(0, OUT), transform: [{ translateX: withTiming(-60, OUT) }, { scale: withTiming(0.94, OUT) }] },
  };
};

// уход карточки в каталоге: opacity 0, y -8 за 200 мс (exit в ToursView.jsx)
const OUT_T = { duration: 200, easing: EASE_IN };
export const tourExit = () => {
  "worklet";
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
    animations: { opacity: withTiming(0, OUT_T), transform: [{ translateY: withTiming(-8, OUT_T) }] },
  };
};
