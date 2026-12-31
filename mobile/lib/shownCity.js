import { router } from "expo-router";
import { useContent } from "../../src/content-context";
import { useSettings } from "../../src/settings-context";
import { cityOfPoint } from "../../src/cities";

// чью карту видели последней (город целиком): откроют карту другого — козёл (CityTravel.js) пойдёт оттуда
let last = null;
export const setLastMapCity = (city) => (last = city);
export const lastMapCity = () => last;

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
