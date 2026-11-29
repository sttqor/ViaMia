import { Images } from "@maplibre/maplibre-react-native";

// метки категорий и стрелка навигации — PNG из тех же svg, что на сайте (src/map-pins.js,
// собираются playbooks/mobile-parity/toolbox/make-pins.mjs); 1×/2×/3× телефон выберет сам
const PINS = {
  "pin-tours": require("../../assets/pins/pin-tours.png"),
  "pin-sight": require("../../assets/pins/pin-sight.png"),
  "pin-museum": require("../../assets/pins/pin-museum.png"),
  "pin-mosque": require("../../assets/pins/pin-mosque.png"),
  "pin-market": require("../../assets/pins/pin-market.png"),
  "pin-cafe": require("../../assets/pins/pin-cafe.png"),
  "pin-food": require("../../assets/pins/pin-food.png"),
  "pin-park": require("../../assets/pins/pin-park.png"),
  "pin-hotel": require("../../assets/pins/pin-hotel.png"),
  "pin-atm": require("../../assets/pins/pin-atm.png"),
  "pin-pharmacy": require("../../assets/pins/pin-pharmacy.png"),
  "pin-hospital": require("../../assets/pins/pin-hospital.png"),
  "nav-arrow": require("../../assets/pins/nav-arrow.png"),
};

export const MapPins = () => <Images images={PINS} />;
