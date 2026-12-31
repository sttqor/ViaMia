import { lazy, Suspense, useState } from "react";
import { Eye, EyeOff, Pencil, Plus, RotateCcw, Save } from "lucide-react";
import { useSettings } from "../settings-context";
import { useContent } from "../content-context";
import { CATEGORIES } from "../data";
import { SELF_TOURS } from "../selfTours";
import { inCity } from "../cities";
import { safeHttp } from "../components/shared";
import { deleteWalk, fetchWalks, saveWalk } from "./agency-api";
import { useList } from "./useList";
import { fromWalk, toWalk, walkId, walkReady } from "./walk-form";
import { Field } from "./ui";

const PickMap = lazy(() => import("../SmallMaps.jsx").then((m) => ({ default: m.PickMap })));

// Прогулки без гида: поправить, скрыть, добавить — без новой сборки. Вшитые лежат в selfTours.js, здесь — их правки (walks в базе).
export function WalksTab() {
  const { t } = useSettings();
  const { cities, city: current, cityName, refresh } = useContent();
  const { list: rows, error, load } = useList(fetchWalks);
  const [cityId, setCityId] = useState(current.id);
  const [open, setOpen] = useState(null); // { walk, row } — walk null у новой
  const [busy, setBusy] = useState(false);

  if (error) return <div className="form-error">{t("ag.loadError")}</div>;
  if (!rows) return <div className="ag-empty">{t("ag.loading")}</div>;

  const rowOf = new Map(rows.map((r) => [r.id, r]));
  const builtIn = new Set(SELF_TOURS.map((w) => w.id));
  const all = [
    ...SELF_TOURS.map((w) => ({ id: w.id, walk: rowOf.get(w.id)?.data || w, row: rowOf.get(w.id) })),
    ...rows.filter((r) => !builtIn.has(r.id)).map((r) => ({ id: r.id, walk: r.data, row: r })),
  ].filter((x) => inCity(x.walk, cityId));

  const saved = () => {
    setOpen(null);
    load();
    refresh();
  };
  async function act(run) {
    setBusy(true);
    try {
      await run();
      saved();
    } catch (err) {
      console.warn(err);
      window.alert(t("ag.saveError"));
    } finally {
      setBusy(false);
    }
  }

  if (open) return <WalkForm key={open.id} item={open} city={cities.find((c) => c.id === cityId)} cities={cities} onClose={() => setOpen(null)} onSaved={saved} />;
  return (
    <>
      <div className="row wrap gap-6" role="group" aria-label={t("adm.w.city")}>
        {cities.map((c) => (
          <button key={c.id} type="button" className={`pill pill-sm ${c.id === cityId ? "on" : ""}`} aria-pressed={c.id === cityId} onClick={() => setCityId(c.id)}>
            {cityName(c.id)}
          </button>
        ))}
      </div>
      <button type="button" className="cta" onClick={() => setOpen({ id: "new", walk: null })}><Plus size={18} /> {t("adm.w.new")}</button>
      {all.map(({ id, walk, row }) => (
        <article key={id} className="card ag-panel">
          <div className="row between gap-6">
            <h2>{walk.title}</h2>
            {row && <span className={`ag-status is-${row.hidden ? "hidden" : "review"}`}>{t(row.hidden ? "adm.w.hidden" : builtIn.has(id) ? "adm.w.changed" : "adm.w.added")}</span>}
          </div>
          <div className="row wrap gap-6">
            <button type="button" className="pill" disabled={busy} onClick={() => setOpen({ id, walk, row })}><Pencil size={14} /> {t("ag.edit")}</button>
            <button type="button" className="pill" disabled={busy} onClick={() => act(() => saveWalk(id, toWalk(fromWalk(walk), walk), !row?.hidden))}>
              {row?.hidden ? <Eye size={14} /> : <EyeOff size={14} />} {t(row?.hidden ? "adm.resume" : "adm.w.hide")}
            </button>
            {row && (
              <button type="button" className="pill" disabled={busy} onClick={() => window.confirm(`${t(builtIn.has(id) ? "adm.w.reset" : "ag.remove")}: ${walk.title}?`) && act(() => deleteWalk(id))}>
                <RotateCcw size={14} /> {t(builtIn.has(id) ? "adm.w.reset" : "ag.remove")}
              </button>
            )}
          </div>
        </article>
      ))}
    </>
  );
}

function WalkForm({ item: { id, walk, row }, city, cities, onClose, onSaved }) {
  const { t, loc } = useSettings();
  const { cityName } = useContent();
  const [f, setF] = useState(() => fromWalk(walk, city));
  const [start] = useState(f);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  // точку ещё не ставили — карта переезжает в выбранный город
  const pickCity = (c) => setF((x) => ({ ...x, city: c.id, ...(!x.pointSet && { lat: c.lat, lng: c.lng }) }));
  const setText = (lang, k) => (e) => setF((x) => ({ ...x, [lang]: { ...x[lang], [k]: e.target.value } }));
  const close = () => (f === start || window.confirm(`${t("ag.unsaved.title")} ${t("ag.unsaved.text")}`)) && onClose();

  async function save() {
    if (!walkReady(f)) return setError("adm.w.need");
    setBusy(true);
    setError(null);
    try {
      await saveWalk(walk ? id : walkId(f.en.title), toWalk(f, walk), row?.hidden || false);
      onSaved();
    } catch (err) {
      console.warn(err);
      setError("ag.saveError");
      setBusy(false);
    }
  }

  return (
    <>
      <section className="card ag-panel">
        <h2>{t(walk ? "adm.w.edit" : "adm.w.new")}</h2>
        <div className="ag-two">
          <Field label={t("adm.w.city")} required>
            <select className="ag-select" value={f.city} onChange={(e) => pickCity(cities.find((c) => c.id === e.target.value))}>
              {cities.map((c) => <option key={c.id} value={c.id}>{cityName(c.id)}</option>)}
            </select>
          </Field>
          <Field label={t("ag.t.category")} required>
            <select className="ag-select" value={f.category} onChange={set("category")}>
              {CATEGORIES.filter((c) => c.id !== "all").map((c) => <option key={c.id} value={c.id}>{loc(c).label}</option>)}
            </select>
          </Field>
        </div>
        <Field label={t("ag.t.hours")} hint={t("ag.t.hoursHint")} required>
          <input className="ag-input" value={f.hours} onChange={set("hours")} inputMode="decimal" />
        </Field>
        <Field label={t("adm.w.photo")} hint={t("adm.w.photoHint")} required>
          <input className="ag-input" value={f.image} onChange={set("image")} placeholder="https://upload.wikimedia.org/…" maxLength={600} />
        </Field>
        {safeHttp(f.image) && <div className="ag-photos"><div className="ag-photo"><img src={f.image} alt="" /></div></div>}
        <span className="ag-label">{t("ag.tour.meeting")}<span className="req"> *</span></span>
        <span className="ag-hint">{t(f.pointSet ? "ag.t.pointSet" : "ag.t.pointHint")}</span>
        <Suspense fallback={<div className="mini-map pick-map" />}>
          <PickMap lat={f.lat} lng={f.lng} onPick={(p) => setF((x) => ({ ...x, ...p, pointSet: true }))} />
        </Suspense>
      </section>

      {["ru", "en"].map((lang) => (
        <section key={lang} className="card ag-panel" lang={lang}>
          <h2>{lang.toUpperCase()}</h2>
          {[["title", 90], ["type", 40], ["place", 80], ["meeting", 300]].map(([k, max]) => (
            <Field key={k} label={t(`ag.t.${k}`)} required>
              <input className="ag-input" value={f[lang][k]} onChange={setText(lang, k)} maxLength={max} />
            </Field>
          ))}
          <Field label={t("ag.t.description")} required>
            <textarea className="ag-textarea" value={f[lang].description} onChange={setText(lang, "description")} maxLength={3000} rows={5} />
          </Field>
          <Field label={t("ag.t.highlights")} hint={t("adm.w.credit", { word: lang === "ru" ? "Фото" : "Photo" })} required>
            <textarea className="ag-textarea" value={f[lang].highlights} onChange={setText(lang, "highlights")} maxLength={3000} rows={6} />
          </Field>
        </section>
      ))}
      <p className="ag-hint">{t("adm.w.langs")}</p>
      {error && <div className="form-error" role="alert">{t(error)}</div>}
      <div className="ag-actions ag-actions-flat">
        <button type="button" className="pill on" disabled={busy} onClick={save}><Save size={14} /> {t(busy ? "ag.saving" : "ag.save")}</button>
        <button type="button" className="pill" disabled={busy} onClick={close}>{t("common.cancel")}</button>
      </div>
    </>
  );
}
