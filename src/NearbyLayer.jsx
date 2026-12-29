import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MessageCircle, Route, Users, X } from "lucide-react";
import { useAuth } from "./auth-context";
import { LoginScreen } from "./Login.jsx";
import { useContent } from "./content-context";
import { useSettings } from "./settings-context";
import { useNearby } from "./useNearby";
import { useNearbyChat } from "./useNearbyChat";
import { NearbyChat } from "./NearbyChat.jsx";
import { distanceM } from "./twogis";
import { getPosition } from "./routing";
import { getEngine } from "./useMapLibre";
import { SHEET } from "./components/shared";

// кружок с фото (или первой буквой) — DOM-метка maplibre, переживает смену стиля карты
function bubble(p, onPick) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "nearby-pin";
  el.setAttribute("aria-label", p.name || "?");
  if (p.avatar_url) {
    const img = document.createElement("img");
    img.src = p.avatar_url;
    img.alt = "";
    el.append(img);
  } else el.textContent = (p.name || "?").slice(0, 1).toUpperCase();
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    onPick(p);
  });
  return el;
}

// «Туристы рядом» на карте (как друзья в 2ГИС): кнопка, согласие, метки других, карточка человека.
// me — [lng, lat] своей геолокации; onLocate — включить её; locateError — геолокация не далась;
// onRoute — проложить путь к человеку; otherSheet — снизу уже карточка места или маршрута (тогда своих не показываем),
// onClaim — убрать её, когда открываем свою.
export function NearbyLayer({ mapRef, ready, me, onLocate, locateError, onRoute, otherSheet, onClaim }) {
  const { t } = useSettings();
  const { user, enabled: authOn } = useAuth();
  const { nearbyOn } = useContent().config; // выключатель с сервера (app_config)
  const { on, people, error, start, stop } = useNearby(user?.id, me);
  const [ask, setAsk] = useState(false);
  const [login, setLogin] = useState(false);
  const [picked, setPicked] = useState(null);
  const [geoErr, setGeoErr] = useState(false);
  const [checking, setChecking] = useState(false);
  const [chatOpen, setChatOpen] = useState(null); // null | "list" | id собеседника
  const [chatPeer, setChatPeer] = useState(null); // { name, avatar } — новый разговор с метки
  const chat = useNearbyChat(user?.id, on);
  const markers = useRef(new Map());
  const onLocateRef = useRef(onLocate);
  const onClaimRef = useRef(onClaim);
  useEffect(() => {
    onLocateRef.current = onLocate;
    onClaimRef.current = onClaim;
  });

  // включено с прошлого раза — сразу берём геолокацию, иначе себя не отправить и других не увидеть
  useEffect(() => {
    if (on && !me) onLocateRef.current();
  }, [on, me]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const { Marker } = getEngine(); // карта готова — значит, движок уже загружен
    const seen = new Set();
    for (const p of on ? people : []) {
      seen.add(p.user_id);
      const old = markers.current.get(p.user_id);
      if (old && old.avatar === p.avatar_url) {
        old.marker.setLngLat([p.lng, p.lat]);
        continue;
      }
      old?.marker.remove();
      const marker = new Marker({ element: bubble(p, (x) => (onClaimRef.current?.(), setAsk(false), setPicked(x))) }).setLngLat([p.lng, p.lat]).addTo(map);
      markers.current.set(p.user_id, { marker, avatar: p.avatar_url });
    }
    for (const [id, m] of markers.current) {
      if (seen.has(id)) continue;
      m.marker.remove();
      markers.current.delete(id);
    }
  }, [people, on, ready, mapRef]);

  useEffect(() => {
    const all = markers.current;
    return () => {
      for (const m of all.values()) m.marker.remove();
      all.clear();
    };
  }, []);

  if (!authOn) return null;
  // включено, а геолокацию запретили — не делаем вид, что человека видно (своя метка в базе сама уйдёт через 15 мин)
  const geoBlocked = on && locateError;
  const pickedNow = picked && people.find((p) => p.user_id === picked.user_id);
  const away = pickedNow && me ? distanceM(me, [pickedNow.lng, pickedNow.lat]) : null;

  function tap() {
    if (!user) return setLogin(true);
    onClaim?.();
    setPicked(null);
    setAsk(true);
  }

  // включаем только с геолокацией: без своей точки тебя не видно и ты никого не видишь
  async function enable() {
    if (!user) return setLogin(true);
    setChecking(true);
    const pos = await getPosition();
    setChecking(false);
    if (!pos) return setGeoErr(true);
    setGeoErr(false);
    setAsk(false);
    onLocate();
    start();
  }

  return (
    <>
      {nearbyOn && (
        <button
          className={`icon-btn map-nearby-btn ${on && !geoBlocked ? "is-on" : ""}`}
          onClick={tap}
          aria-label={t("near.button")}
          title={t("near.button")}
          aria-pressed={on}
        >
          <Users size={18} />
          {on && people.length > 0 && <span className="map-nearby-count">{people.length}</span>}
        </button>
      )}

      {on && (
        <button className="icon-btn map-chat-btn" onClick={() => (onClaim?.(), setChatOpen("list"))} aria-label={t("near.chat")} title={t("near.chat")}>
          <MessageCircle size={18} />
          {chat.unread > 0 && <span className="map-nearby-count">{chat.unread}</span>}
        </button>
      )}

      <AnimatePresence>
        {ask && !otherSheet && (
          <motion.div key="near-ask" className="map-sheet" {...SHEET}>
            <div className="map-sheet-head">
              <span className="map-sheet-icon" style={{ background: "var(--terracotta)" }}>
                <Users size={18} color="#fff" />
              </span>
              <span className="map-sheet-title">
                <b>{t("near.title")}</b>
                <small>{t(on ? "near.onNow" : "near.sub")}</small>
              </span>
              <button type="button" className="map-sheet-close" onClick={() => setAsk(false)} aria-label={t("map.poi.close")}>
                <X size={18} />
              </button>
            </div>
            <div className="map-sheet-row">{t(on ? (people.length ? "near.seeing" : "near.nobody") : "near.explain")}</div>
            {!on && <div className="map-sheet-row">{t("near.photoTip")}</div>}
            {geoErr && !on && (
              <div className="map-sheet-row near-warn" role="alert">
                {t("near.needGeo")}
              </div>
            )}
            <div className="map-sheet-actions">
              {on ? (
                <button
                  type="button"
                  className="map-sheet-btn"
                  onClick={() => {
                    stop();
                    setAsk(false);
                    setPicked(null);
                  }}
                >
                  {t("near.off")}
                </button>
              ) : (
                <button type="button" className="map-sheet-btn is-main" onClick={enable} disabled={checking}>
                  {t("near.on")}
                </button>
              )}
            </div>
          </motion.div>
        )}
        {chatOpen && on && (
          <NearbyChat
            key="near-chat"
            chat={chat}
            open={chatOpen}
            peerInfo={chatPeer}
            online={people.map((p) => p.user_id)}
            onOpen={setChatOpen}
            onClose={() => setChatOpen(null)}
          />
        )}
        {pickedNow && !ask && !chatOpen && !otherSheet && (
          <motion.div key={pickedNow.user_id} className="map-sheet" {...SHEET}>
            <div className="map-sheet-head">
              <span className="nearby-pin is-static">
                {pickedNow.avatar_url ? <img src={pickedNow.avatar_url} alt="" /> : (pickedNow.name || "?").slice(0, 1).toUpperCase()}
              </span>
              <span className="map-sheet-title">
                <b>{pickedNow.name || t("near.anon")}</b>
                <small>{away != null ? t("near.away", { n: Math.max(100, Math.round(away / 100) * 100) }) : t("near.approx")}</small>
              </span>
              <button type="button" className="map-sheet-close" onClick={() => setPicked(null)} aria-label={t("map.poi.close")}>
                <X size={18} />
              </button>
            </div>
            <div className="map-sheet-row">{t("near.approx")}</div>
            <div className="map-sheet-actions">
              <button
                type="button"
                className="map-sheet-btn is-main"
                onClick={() => {
                  setPicked(null);
                  setChatPeer({ name: pickedNow.name, avatar: pickedNow.avatar_url });
                  setChatOpen(pickedNow.user_id);
                }}
              >
                <MessageCircle size={16} /> {t("near.write")}
              </button>
              <button
                type="button"
                className="map-sheet-btn"
                onClick={() => {
                  setPicked(null);
                  onRoute(pickedNow);
                }}
              >
                <Route size={16} /> {t("near.walkTo")}
              </button>
            </div>
          </motion.div>
        )}
        {geoBlocked && (
          <motion.div key="near-geo" className="map-locate-toast is-top" role="alert" {...SHEET}>
            {t("near.needGeo")}
          </motion.div>
        )}
        {error && on && !geoBlocked && (
          <motion.div key="near-err" className="map-locate-toast is-top" {...SHEET}>
            {t("near.error")}
          </motion.div>
        )}
      </AnimatePresence>

      {login && (
        <div className="map-login">
          <LoginScreen
            onBack={() => {
              setLogin(false);
              setAsk(true); // вошёл — сразу к «показать меня»; не вошёл — карточка просто закроется крестиком
            }}
          />
        </div>
      )}
    </>
  );
}
