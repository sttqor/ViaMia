// Строка под маршрутом: «Взять день с собой» — путь и карта без сети (useTakeDay.js). На телефоне — mobile/lib/route/TakeDay.js.
import { Check, CloudDownload } from "lucide-react";
import { useContent } from "./content-context";
import { useSettings } from "./settings-context";
import { downloadOshMap, offlineMapSaved, offlineSupported } from "./offlineMap";
import { useTakeDay } from "./useTakeDay";

const MAP = { download: downloadOshMap, saved: offlineMapSaved };

export function TakeDay({ items }) {
  const { t } = useSettings();
  const { city } = useContent();
  const { pct, error, ready, take, can, mb } = useTakeDay(items, city, MAP);
  if (!can || !offlineSupported()) return null;
  const busy = pct != null;
  const sub = busy ? t("offline.progress", { pct }) : error ? t("offline.error") : ready ? t("day.keptSub") : t(mb ? "day.keepSub" : "day.keepSub0", { mb });
  return (
    <button type="button" className="take-day card" onClick={take} disabled={busy || ready} aria-busy={busy}>
      {ready ? <Check size={18} color="var(--green)" /> : <CloudDownload size={18} color="var(--terracotta)" />}
      <span className="grow">
        <b>{t(ready ? "day.kept" : "day.keep")}</b>
        <span className={error ? "is-danger" : "muted"} role="status">{sub}</span>
        {busy && <span className="offline-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>}
      </span>
    </button>
  );
}
