// Строка в профиле: скачать карту города для работы без интернета (src/offlineMap.js).
import { useState } from "react";
import { ChevronRight, CloudDownload, Check } from "lucide-react";
import { useContent } from "./content-context";
import { useSettings } from "./settings-context";
import { downloadOshMap, offlineMapSaved, offlineSupported } from "./offlineMap";
import { offlineMb } from "./tiles";

export function OfflineMapRow() {
  const { t, fmtDate } = useSettings();
  const { city, cityName } = useContent();
  const [state, setState] = useState(() => ({ saved: offlineMapSaved(city.id), pct: null, error: false }));
  const busy = state.pct != null;
  const supported = offlineSupported() && Boolean(city.bbox);

  function start() {
    if (busy || !supported) return;
    setState((s) => ({ ...s, pct: 0, error: false }));
    downloadOshMap(city, (done, total) => setState((s) => ({ ...s, pct: Math.round((done / total) * 100) })))
      .then(() => setState({ saved: offlineMapSaved(city.id), pct: null, error: false }))
      .catch(() => setState((s) => ({ ...s, pct: null, error: true })));
  }

  const sub = !supported
    ? t("offline.unsupported")
    : busy
      ? t("offline.progress", { pct: state.pct })
      : state.error
        ? t("offline.error")
        : state.saved
          ? t("offline.saved", { date: fmtDate(state.saved.slice(0, 10)) })
          : t("offline.get", { mb: offlineMb(city.id) });

  return (
    <button className="row-btn" onClick={start} disabled={busy || !supported} aria-busy={busy}>
      <span className="row">
        {state.saved && !busy ? <Check size={16} color="var(--green)" /> : <CloudDownload size={16} color="var(--terracotta)" />}
        <span className="grow">
          <span>{t("offline.title", { city: cityName(city.id) })}</span>
          <span className={`muted t-xs ${state.error ? "is-danger" : ""}`}>{sub}</span>
          {busy && (
            <span className="offline-bar" aria-hidden="true">
              <span style={{ width: `${state.pct}%` }} />
            </span>
          )}
        </span>
      </span>
      <ChevronRight size={16} color="var(--muted-2)" />
    </button>
  );
}
