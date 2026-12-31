// Нижние карточки карты: место, список «рядом», маршрут. Тянутся за верхнюю часть: вверх — раскрыть, вниз — свернуть или закрыть.
import { useState } from "react";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { ArrowDown, ArrowUp, Bookmark, Camera, Car, Check, Clock, Footprints, Globe, Lightbulb, Map as MapIcon, MapPin, Navigation, PenLine, Phone, RotateCw, Route, Share2, Stamp, TriangleAlert, X } from "lucide-react";
import { C_TOUR, CAT } from "./mapStyle";
import { instaUrl, openStatus, phones, placeTags, placeUrl, statusText, telUrl, weekRows } from "./place-card";
import { SHEET, SPRING, safeHttp } from "./components/shared";
import { thumb } from "./place-search";
import { MailLink } from "./MailLink.jsx";
import { useContent } from "./content-context";
import { useSettings } from "./settings-context";
import { OWN_MAX, moveStop, removeStop } from "./own-route";
import { TIPS } from "./tips-data.js";
import { twoGisPlace } from "./twogis";
import { getPosition } from "./routing";
import { useCheckIn } from "./useCheckIn";
import { trackUse } from "./track";
import { useShareLink } from "./useShareLink";
import PHOTOS from "./place-photos.json"; // scripts/fetch-photos.mjs

const PLACE_TIP = { mosque: "mosque-shoes", market: "bazaar-haggle" }; // у места — один совет к случаю
const SWIPE_PX = 36;

// full/setFull — раскрыта ли карточка; без setFull раскрывать нечего, вниз — закрыть
function Sheet({ className = "", head, full, setFull, onClose, children }) {
  const { t } = useSettings();
  const drag = useDragControls();
  return (
    <motion.div
      className={`map-sheet ${full ? "is-full" : ""} ${className}`}
      {...SHEET}
      drag="y"
      dragControls={drag}
      dragListener={false}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={0.25}
      onDragEnd={(_, { offset }) => {
        if (offset.y < -SWIPE_PX) setFull?.(true);
        else if (offset.y > SWIPE_PX) full ? setFull(false) : onClose();
      }}
    >
      <div className="map-sheet-grip" onPointerDown={(e) => drag.start(e)}>
        {setFull && (
          <button type="button" className="map-sheet-handle" onClick={() => setFull(!full)} aria-expanded={Boolean(full)} aria-label={t("common.details")}>
            <span />
          </button>
        )}
        {head}
      </div>
      {children}
    </motion.div>
  );
}

function Head({ color, Icon, title, sub, closeLabel, onClose }) {
  return (
    <div className="map-sheet-head">
      <span className="map-sheet-icon" style={{ background: color }}>
        <Icon size={18} color="#fff" />
      </span>
      <span className="map-sheet-title">
        <b>{title}</b>
        <small>{sub}</small>
      </span>
      <button type="button" className="map-sheet-close" onClick={onClose} onPointerDown={(e) => e.stopPropagation()} aria-label={closeLabel}>
        <X size={18} />
      </button>
    </div>
  );
}

// нет фото или не загрузилось — карточка просто без него; автор и лицензия обязательны по условиям Commons
function Photo({ place, name }) {
  const [failed, setFailed] = useState(false);
  const photo = PHOTOS[place.id];
  if (!photo || failed) return null;
  return (
    <figure className="map-sheet-photo">
      <img src={photo.src} alt={name} onError={() => setFailed(true)} />
      <figcaption>
        <a href={photo.page} target="_blank" rel="noreferrer">{photo.by}</a>
      </figcaption>
    </figure>
  );
}

// круглый значок вида места или его фото
export function HitIcon({ img, color, Icon }) {
  const [failed, setFailed] = useState(false);
  if (img && !failed) return <img className="map-hit-img" src={thumb(img)} alt="" loading="lazy" onError={() => setFailed(true)} />;
  return (
    <span className="map-sheet-icon is-sm" style={{ background: color }}>
      <Icon size={14} color="#fff" />
    </span>
  );
}

export function Status({ hours }) {
  const { t, lang } = useSettings();
  const st = openStatus(hours);
  return st && <span className={`map-open ${st.open ? "is-open" : ""}`}>{statusText(st, t, lang)}</span>;
}

// ── карточка места ──
export function PlaceSheet({ place, name, dist, saved, been, onToggleSave, onCheckIn, onRoute, onClose }) {
  const { t, loc, lang } = useSettings();
  const { city } = useContent();
  const [full, setFull] = useState(false);
  const [copied, share] = useShareLink();
  const { busy, note, checkIn } = useCheckIn({ place, been, onMark: onCheckIn, getPosition });

  const cat = CAT[place.cat];
  const tels = phones(place);
  const insta = instaUrl(place);
  const web = safeHttp(place.web);
  const tags = placeTags(place);
  const week = weekRows(place.hours, lang);
  const tip = TIPS.find((x) => x.id === PLACE_TIP[place.cat]);

  return (
    <Sheet
      full={full}
      setFull={setFull}
      onClose={onClose}
      head={<Head color={cat.color} Icon={cat.Icon} title={name} sub={[t(`map.cat.${place.cat}`), dist].filter(Boolean).join(" · ")} closeLabel={t("map.poi.close")} onClose={onClose} />}
    >
      <Photo place={place} name={name} />
      {openStatus(place.hours) && (
        <div className="map-sheet-row">
          <Clock size={14} /> <Status hours={place.hours} />
        </div>
      )}
      <div className="map-sheet-actions">
        <button type="button" className="map-sheet-btn is-main" onClick={onRoute}>
          <Route size={18} /> {t("map.poi.route")}
        </button>
        {tels[0] && (
          <a className="map-sheet-btn" href={telUrl(tels[0])}>
            <Phone size={16} /> {t("map.poi.call")}
          </a>
        )}
        <button type="button" className={`map-sheet-btn ${saved ? "is-saved" : ""}`} aria-pressed={saved} onClick={onToggleSave}>
          <Bookmark size={16} fill={saved ? "currentColor" : "none"} /> {t(saved ? "map.poi.saved" : "common.save")}
        </button>
        <button type="button" className={`map-sheet-btn ${been ? "is-saved" : ""}`} aria-pressed={been} aria-busy={busy} disabled={busy} onClick={checkIn}>
          <Stamp size={16} /> {t(been ? "map.poi.beenOn" : "map.poi.been")}
        </button>
        <button type="button" className="map-sheet-btn" onClick={() => (trackUse("share", city.id, place.id), share(name, placeUrl(place)))}>
          {copied ? <Check size={16} /> : <Share2 size={16} />} {t(copied ? "map.poi.copied" : "map.poi.share")}
        </button>
        <a className="map-sheet-btn" href={twoGisPlace(place.lat, place.lng)} target="_blank" rel="noreferrer">
          <MapIcon size={16} /> {t("map.poi.open2gis")}
        </a>
      </div>
      {note && (
        <div className="map-sheet-row" role="status">
          <MapPin size={14} /> {t(note)}
        </div>
      )}
      <AnimatePresence initial={false}>
        {full && (
          <motion.div key="more" className="map-sheet-more" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING}>
            <div>
              {place.addr && (
                <div className="map-sheet-row">
                  <MapPin size={16} /> <span>{place.addr}</span>
                </div>
              )}
              {week.length > 0 ? (
                <div className="map-sheet-row is-top">
                  <Clock size={16} />
                  <dl className="map-hours">
                    {week.map((r) => (
                      <div key={r.days}>
                        <dt>{r.days}</dt>
                        <dd>{r.text || t("map.open.dayOff")}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : (
                place.hours && (
                  <div className="map-sheet-row">
                    <Clock size={16} /> <span>{place.hours}</span>
                  </div>
                )
              )}
              {tels.map((x) => (
                <a key={x} className="map-sheet-row is-link" href={telUrl(x)}>
                  <Phone size={16} /> <span>{x}</span>
                </a>
              ))}
              {web && (
                <a className="map-sheet-row is-link" href={web} target="_blank" rel="noreferrer">
                  <Globe size={16} /> <span>{web.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}</span>
                </a>
              )}
              {insta && (
                <a className="map-sheet-row is-link" href={insta} target="_blank" rel="noreferrer">
                  <Camera size={16} /> <span>@{place.insta}</span>
                </a>
              )}
              {tags.length > 0 && (
                <div className="map-tags">
                  {tags.map((k) => (
                    <span key={k}>{t(k)}</span>
                  ))}
                </div>
              )}
              {tip && (
                <div className="map-sheet-row map-sheet-tip">
                  <Lightbulb size={16} /> <span>{loc(tip).title}</span>
                </div>
              )}
              <MailLink className="map-sheet-row is-link" subject={`${t("map.poi.fixMail", { name })} · ${place.id}`}>
                <PenLine size={16} /> <span>{t("map.poi.fix")}</span>
              </MailLink>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Sheet>
  );
}

// ── список «рядом» ──
export function PlaceList({ cat, places, placeName, distOf, onPick, onRoute, onClose }) {
  const { t, plural } = useSettings();
  const [full, setFull] = useState(false);
  const c = CAT[cat];
  return (
    <Sheet
      className="map-list"
      full={full}
      setFull={setFull}
      onClose={onClose}
      head={<Head color={c?.color || C_TOUR} Icon={c?.Icon || MapPin} title={c ? t(`map.cat.${cat}`) : t("map.near")} sub={c && plural("pl.places", places.length)} closeLabel={t("map.poi.close")} onClose={onClose} />}
    >
      {cat === "saved" && places.length === 0 && <p className="muted">{t("saved.emptyText")}</p>}
      <ul>
        {places.map((p) => {
          const pc = CAT[p.cat];
          const dist = distOf(p);
          return (
            <li key={p.id}>
              <button type="button" className="map-list-row" onClick={() => onPick(p)}>
                <HitIcon img={p.img || PHOTOS[p.id]?.src} color={pc.color} Icon={pc.Icon} />
                <span className="map-result-text">
                  <b>{placeName(p)}</b>
                  <small>{[cat !== p.cat && t(`map.cat.${p.cat}`), dist, p.addr].filter(Boolean).join(" · ") || t(`map.cat.${p.cat}`)}</small>
                  <Status hours={p.hours} />
                </span>
              </button>
              <button type="button" className="map-list-go" onClick={() => onRoute(p)} aria-label={`${t("map.poi.route")}: ${placeName(p)}`}>
                <Route size={18} />
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

function fmtKm(m, locale, t) {
  const km = Math.max(0.1, m / 1000);
  return t("unit.km", { n: new Intl.NumberFormat(locale, { maximumFractionDigits: km < 10 ? 1 : 0 }).format(km) });
}

// ── маршрут: способ, остановки, «начать» ── mapReady — навигатору нужна загруженная карта
export function RouteSheet({ route, mapReady, setMode, setStops, onRetry, onStart, onClose }) {
  const { t, locale, fmtDuration } = useSettings();
  const { city, cityName } = useContent();
  const own = Boolean(route.build); // «свой маршрут»: точки можно двигать и убирать, кнопки не прыгают, пока линия считается
  const drawn = route.data?.coords.length > 1;
  const done = route.data && !route.loading && drawn;
  const canStart = own ? drawn : done;
  const noRoad = Boolean(route.data?.approx) && !route.loading && drawn; // дорогу не нашли, на карте — только направление
  const last = route.stops[route.stops.length - 1];
  const km = done && fmtKm(route.data.distance, locale, t);
  const sub = noRoad ? [t("map.nav.straight", { km })] : done ? [km, fmtDuration(Math.max(1, Math.round(route.data.duration / 60)))] : own && !route.loading ? [] : [t("map.nav.loading")];
  if (own || route.stops.length > 1) sub.push(t("map.nav.stops", { n: route.stops.length }));
  const note = !noRoad && (route.note || (done && !own && !route.startIsMe && "nav.demoHint"));
  return (
    <Sheet className="map-route" onClose={onClose} head={<Head color={C_TOUR} Icon={Route} title={route.title} sub={sub.join(" · ")} closeLabel={t("map.nav.end")} onClose={onClose} />}>
      <div className="map-route-modes" role="tablist">
        {[
          { id: "foot", Icon: Footprints, label: t("map.nav.walk") },
          { id: "car", Icon: Car, label: t("map.nav.car") },
        ].map((m) => (
          <button key={m.id} type="button" role="tab" aria-selected={route.mode === m.id} className={`map-chip ${route.mode === m.id ? "is-on" : ""}`} onClick={() => setMode(m.id)}>
            <m.Icon size={14} /> {m.label}
          </button>
        ))}
      </div>
      {own && (!drawn || route.stops.length >= OWN_MAX) && (
        <div className="map-sheet-row">{route.stops.length >= OWN_MAX ? t("map.own.max", { n: OWN_MAX }) : t("map.own.hint")}</div>
      )}
      <ol className={`map-route-stops ${own ? "is-own" : ""}`}>
        {route.start && <li className="is-start">{route.startIsMe ? t("map.nav.fromMe") : cityName(city.id)}</li>}
        {route.stops.map((s, i) => (
          <li key={`${s.lng},${s.lat},${i}`}>
            <b>{i + 1}</b>
            <span>{s.label}</span>
            {own && (
              <>
                <button type="button" disabled={i === 0} onClick={() => setStops((x) => moveStop(x, i, -1))} aria-label={`${t("map.own.up")}: ${i + 1}`}>
                  <ArrowUp size={16} />
                </button>
                <button type="button" disabled={i === route.stops.length - 1} onClick={() => setStops((x) => moveStop(x, i, 1))} aria-label={`${t("map.own.down")}: ${i + 1}`}>
                  <ArrowDown size={16} />
                </button>
                <button type="button" onClick={() => setStops((x) => removeStop(x, i))} aria-label={`${t("map.own.remove")}: ${i + 1}`}>
                  <X size={16} />
                </button>
              </>
            )}
          </li>
        ))}
      </ol>
      {note && <div className="map-sheet-row">{t(note)}</div>}
      {noRoad && (
        <div className="map-route-warn" role="alert">
          <TriangleAlert size={20} /> <span>{t("map.nav.failed")}</span>
        </div>
      )}
      {canStart && (
        <div className="map-sheet-actions">
          {noRoad ? (
            <button type="button" className="map-sheet-btn is-main" onClick={onRetry}>
              <RotateCw size={18} /> {t("status.retry")}
            </button>
          ) : (
            <button type="button" className="map-sheet-btn is-main" disabled={!mapReady || !done} onClick={() => onStart(route.startIsMe ? "live" : "demo")}>
              <Navigation size={18} /> {t(route.startIsMe ? "nav.start" : "nav.demo")}
            </button>
          )}
          <a className="map-sheet-btn" href={twoGisPlace(last.lat, last.lng)} target="_blank" rel="noreferrer">
            <MapIcon size={16} /> {t("map.poi.open2gis")}
          </a>
        </div>
      )}
    </Sheet>
  );
}
