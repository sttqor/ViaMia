import { createContext, useContext } from "react";

export const ContentContext = createContext(null);

// { tours, allTours, facts, config: { minVersion, nearbyOn }, byId(id), refresh(), source: "local" | "cache" | "remote",
//   city — выбранный город, cities — открытые, cityName(id), cityTours и selfTours — туры этого города, otherTours — остальных открытых }
// tours и allTours — по всем городам: для избранного, броней и профиля агентства
export function useContent() {
  const value = useContext(ContentContext);
  if (!value) throw new Error("useContent нужно вызывать внутри <ContentProvider>");
  return value;
}
