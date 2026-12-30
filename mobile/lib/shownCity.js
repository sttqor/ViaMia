import { router } from "expo-router";
import { useContent } from "../../src/content-context";
import { useSettings } from "../../src/settings-context";
import { inCity, regionsOf } from "../../src/cities";

// чья карта уже нарисована: козёл (CityTravel.js) ждёт её, если человек на вкладке карты
let shown = null;
export const setShownCity = (id) => (shown = id);
export const isShownCity = (id) => shown === id;

// точка тура на карте; тур не из этого города — сначала переходим в город старта (showOnMap в src/App.jsx)
export function useShowOnMap() {
  const { city, cities } = useContent();
  const { setCity } = useSettings();
  return (tour, label) => {
    const start = regionsOf(tour)[0];
    if (!inCity(tour, city.id) && cities.some((c) => c.id === start)) setCity(start);
    router.navigate({ pathname: "/map", params: { to: `${tour.lat},${tour.lng}`, label } });
  };
}
