import { router } from "expo-router";
import { useContent } from "../../src/content-context";
import { useSettings } from "../../src/settings-context";
import { cityOfPoint } from "../../src/cities";

// чья карта уже нарисована: козёл (CityTravel.js) ждёт её, если человек на вкладке карты
let shown = null;
export const setShownCity = (id) => (shown = id);
export const isShownCity = (id) => shown === id;

// точка тура на карте; она в другом городе — сначала переходим туда (showOnMap в src/App.jsx)
export function useShowOnMap() {
  const { city, cities } = useContent();
  const { setCity } = useSettings();
  return (tour, label) => {
    const there = cityOfPoint(cities, city, tour);
    if (there !== city.id) setCity(there);
    router.navigate({ pathname: "/map", params: { to: `${tour.lat},${tour.lng}`, label } });
  };
}
