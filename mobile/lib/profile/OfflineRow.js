import { useState } from "react";
import { View } from "react-native";
import { Check, CloudDownload } from "lucide-react-native";
import { useContent } from "../../../src/content-context";
import { useSettings } from "../../../src/settings-context";
import { offlineMb } from "../../../src/tiles";
import { downloadOshMap, offlineMapSaved } from "../map/offline";
import { useColors } from "../theme";
import { Row } from "./rows";

// карта выбранного города без интернета — как src/OfflineMapRow.jsx; родитель ставит key={city.id}
export function OfflineRow() {
  const { t, fmtDate } = useSettings();
  const { city, cityName } = useContent();
  const c = useColors();
  const [state, setState] = useState(() => ({ saved: offlineMapSaved(city.id), pct: null, error: false }));
  const busy = state.pct !== null;
  const get = () => {
    setState((o) => ({ ...o, pct: 0, error: false }));
    downloadOshMap(city, (done, total) => setState((o) => ({ ...o, pct: Math.round((done / total) * 100) })))
      .then(() => setState({ saved: offlineMapSaved(city.id), pct: null, error: false }))
      .catch(() => setState((o) => ({ ...o, pct: null, error: true })));
  };
  return (
    <>
      <Row
        Icon={state.saved && !busy ? Check : CloudDownload}
        title={t("offline.title", { city: cityName(city.id) })}
        sub={busy ? t("offline.progress", { pct: state.pct }) : state.error ? t("offline.error") : state.saved ? t("offline.saved", { date: fmtDate(state.saved.slice(0, 10)) }) : t("offline.get", { mb: offlineMb(city.id) })}
        onPress={busy ? undefined : get}
      />
      {busy && (
        <View style={{ height: 4, borderRadius: 2, overflow: "hidden", backgroundColor: c.bg2 }}>
          <View style={{ height: 4, width: `${state.pct}%`, backgroundColor: c.accent }} />
        </View>
      )}
    </>
  );
}
