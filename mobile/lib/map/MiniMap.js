import { View } from "react-native";
import { Camera, GeoJSONSource, Layer, Map } from "@maplibre/maplibre-react-native";
import { RADIUS, useColors } from "../theme";
import { useMapStyle } from "./useMapStyle";

// маленькая карта точки (тур, место встречи) — как MiniMap в src/OshMap.jsx: не двигается, метка с подписью
export function MiniMap({ lat, lng, label, zoom = 15 }) {
  const c = useColors();
  const { json, font } = useMapStyle();
  const spot = { type: "Feature", geometry: { type: "Point", coordinates: [lng, lat] }, properties: { label: label || "" } };
  return (
    <View pointerEvents="none" style={{ height: 180, borderRadius: RADIUS.btn, overflow: "hidden", backgroundColor: c.bg2 }}>
      {json && (
        <Map style={{ flex: 1 }} mapStyle={json} logo={false} attribution={false}>
          {/* сменилось место — точка и карта переезжают без пересоздания (как jumpTo на сайте) */}
          <Camera center={[lng, lat]} zoom={zoom} duration={0} />
          <GeoJSONSource id="spot" data={spot}>
            {/* shortcut: метка — кружок, а не пин «pin-tours» сайта; пины со значками — вместе с картой */}
            <Layer id="spot-dot" type="circle" paint={{ "circle-color": c.accent, "circle-radius": 9, "circle-stroke-color": c.card, "circle-stroke-width": 3 }} />
            <Layer
              id="spot-label"
              type="symbol"
              layout={{ "text-field": ["get", "label"], "text-font": font, "text-size": 12, "text-offset": [0, 1.6], "text-anchor": "top" }}
              paint={{ "text-color": c.ink, "text-halo-color": c.card, "text-halo-width": 1.5 }}
            />
          </GeoJSONSource>
        </Map>
      )}
    </View>
  );
}
