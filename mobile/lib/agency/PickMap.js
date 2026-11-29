import { View } from "react-native";
import { Camera, GeoJSONSource, Layer, Map } from "@maplibre/maplibre-react-native";
import { RADIUS, useColors } from "../theme";
import { useMapStyle } from "../map/useMapStyle";

// точка встречи: тап по карте ставит метку — как PickMap в src/OshMap.jsx
export function PickMap({ lat, lng, onPick }) {
  const c = useColors();
  const { json } = useMapStyle();
  const pin = { type: "Feature", geometry: { type: "Point", coordinates: [lng, lat] }, properties: {} };
  return (
    <View style={{ height: 220, borderRadius: RADIUS.card, overflow: "hidden", borderWidth: 1, borderColor: c.line, backgroundColor: c.bg2 }}>
      {json && (
        <Map style={{ flex: 1 }} mapStyle={json} logo={false} onPress={(e) => { const [x, y] = e.nativeEvent.lngLat; onPick({ lat: +y.toFixed(6), lng: +x.toFixed(6) }); }}>
          <Camera initialViewState={{ center: [lng, lat], zoom: 14 }} minZoom={9} maxZoom={19} />
          <GeoJSONSource id="pick" data={pin}>
            <Layer id="pick-dot" type="circle" paint={{ "circle-color": c.accent, "circle-radius": 9, "circle-stroke-color": c.card, "circle-stroke-width": 3 }} />
          </GeoJSONSource>
        </Map>
      )}
    </View>
  );
}
