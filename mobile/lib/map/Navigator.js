// Пошаговое ведение по маршруту поверх карты — как src/Navigator.jsx (сайт): плашка манёвра,
// камера за человеком с наклоном и поворотом, голос (expo-speech), перестроение при сходе,
// «вы прибыли» на каждой остановке, экран не гаснет (expo-keep-awake). demo — стрелка едет сама.
// Свернули приложение или погас экран — GPS и голос продолжают (lib/map/background.js).
// Геометрия и манёвры — общие: src/navigation.js, src/routing.js.
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Speech from "expo-speech";
import { useKeepAwake } from "expo-keep-awake";
import { Check, Crosshair, Flag, Volume2, VolumeX } from "lucide-react-native";
import { bearing, buildSteps, measure, meters, pointAt, project, remainingLine } from "../../../src/navigation";
import { fetchRoute } from "../../../src/routing";
import { useSettings } from "../../../src/settings-context";
import { spring } from "../motion";
import { FONT, H, RADIUS, useColors } from "../theme";
import { watchNavPosition } from "./background";
import { useAboveTabBar } from "./layout";
import { EnterText, EnterView } from "../Enter";

const SPRING = spring(320);
const MUTE_KEY = "osh-nav-muted";
const VOICE_AT = { foot: [120, 15], car: [500, 150, 30] }; // пороги подсказок до манёвра, м (последний — «сейчас»)
const OFF_ROUTE_M = { foot: 35, car: 60 }; // дальше от линии — сошёл с маршрута
const DEMO_SPEED = { foot: 6, car: 20 }; // м/с в демо (быстрее реальной)

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

// какая остановка в конце участка leg (маршрут «от вас» — участки 1:1 с остановками)
const stopOfLeg = (leg, route) => (route.start ? leg : leg + 1);

const fromTop = (dy) => () => {
  "worklet";
  return { initialValues: { opacity: 0, transform: [{ translateY: dy }] }, animations: { opacity: withTiming(1, SPRING), transform: [{ translateY: withTiming(0, SPRING) }] } };
};
const fadeOut = () => {
  "worklet";
  return { initialValues: { opacity: 1 }, animations: { opacity: withTiming(0, { duration: 200 }) } };
};

// camera — ref камеры карты; setMe(point, heading) — стрелка; setLine(coords) — остаток линии;
// userMoved — растёт, когда человек сдвинул карту пальцем (тогда перестаём следовать)
export function Navigator({ camera, route, demo, onReroute, onExit, setMe, setLine, userMoved }) {
  useKeepAwake("viamia-nav");
  const { t, plural, locale, lang, fmtDuration } = useSettings();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const above = useAboveTabBar();
  const mode = route.mode;

  const geo = useMemo(() => {
    const coords = route.data.coords;
    const { cum, total } = measure(coords);
    return { coords, cum, total, steps: buildSteps(route.data, coords, cum) };
  }, [route.data]);

  const [view, setView] = useState({ hasFix: false, along: 0, next: null, after: null, distTo: 0 });
  const [following, setFollowing] = useState(true);
  const [muted, setMuted] = useState(readMuted);
  const [notice, setNotice] = useState(null);
  const [finished, setFinished] = useState(false);
  const [denied, setDenied] = useState(false); // геолокация запрещена

  const S = useRef({ lastIdx: 0, along: 0, off: 0, lastReroute: 0, stop: 0, spoken: new Set(), lastPos: null, heading: 0, simS: 0 });
  const live = useRef({});
  useEffect(() => {
    live.current = { geo, route, following, muted, finished, t, plural, locale, lang, demo, onReroute, mode, setMe, setLine };
  });

  useEffect(() => {
    Object.assign(S.current, { lastIdx: 0, along: 0, off: 0, stop: 0, spoken: new Set(), simS: 0 });
  }, [geo]);

  // сдвинули карту пальцем — не следуем, показываем «вернуться»
  const moved0 = useRef(userMoved);
  useEffect(() => {
    if (userMoved !== moved0.current) setFollowing(false);
  }, [userMoved]);

  // голос: язык интерфейса, если есть такой голос в телефоне
  const voice = useRef(null);
  useEffect(() => {
    Speech.getAvailableVoicesAsync()
      .then((vs) => (voice.current = vs.find((v) => v.language?.toLowerCase().startsWith(lang)) || null))
      .catch(() => {});
  }, [lang]);
  function speak(text) {
    if (live.current.muted || !text) return;
    Speech.stop();
    // свой аудиосеанс синтезатора — iOS говорит и в фоне (UIBackgroundModes audio), музыку приглушает
    Speech.speak(text, { language: voice.current?.language || live.current.locale, voice: voice.current?.identifier, useApplicationAudioSession: false });
  }

  const instruction = (step, tt) => {
    if (!step) return "";
    const base = tt(step.key, step.vars);
    return step.road && !step.arrive ? `${base} ${tt("nav.onto", { road: step.road })}` : base;
  };
  const showDist = (m) =>
    m >= 1000
      ? t("unit.km", { n: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(m / 1000) })
      : t("unit.m", { n: m >= 100 ? Math.round(m / 10) * 10 : Math.max(5, Math.round(m / 5) * 5) });
  const sayDist = (m) => {
    const { plural: pl } = live.current;
    if (m >= 1000) return pl("pl.kilometers", Math.round(m / 100) / 10);
    return pl("pl.meters", m >= 100 ? Math.round(m / 50) * 50 : Math.max(10, Math.round(m / 10) * 10));
  };

  // один фикс положения — всё остальное считается отсюда (как onFix на сайте)
  function onFix(p, gpsHeading, speed) {
    const L = live.current;
    const st = S.current;
    const { coords, cum, steps } = L.geo;
    if (coords.length < 2 || L.finished) return;

    const proj = project(coords, cum, p, st.lastIdx);
    const off = proj.dist > OFF_ROUTE_M[L.mode];
    if (off && !L.demo) {
      st.off += 1;
      if (st.off >= 3 && Date.now() - st.lastReroute > 15000) {
        st.lastReroute = Date.now();
        st.off = 0;
        setNotice(L.t("nav.rerouting"));
        const rest = L.route.stops.slice(stopOfLeg(st.stop, L.route));
        fetchRoute([p, ...rest.map((s) => [s.lng, s.lat])], L.mode)
          .then((data) => {
            setNotice(null);
            // нет сети — пришли прямые линии: старый маршрут по улицам полезнее, через 15 с спросим ещё раз
            if (!data.approx || L.route.data.approx) L.onReroute(data, p, rest);
          })
          .catch(() => setNotice(null));
      }
    } else {
      st.off = 0;
      st.lastIdx = proj.idx;
      st.along = proj.along;
    }

    let heading = st.heading;
    if (!off) heading = proj.heading;
    else if (gpsHeading != null && gpsHeading >= 0 && !Number.isNaN(gpsHeading) && (speed ?? 0) > 0.7) heading = gpsHeading;
    else if (st.lastPos && meters(st.lastPos, p) > 3) heading = bearing(st.lastPos, p);
    st.heading = heading;
    st.lastPos = p;

    const along = st.along;
    for (const s of steps) {
      if (!s.arrive || s.leg < st.stop) continue;
      const stop = L.route.stops[stopOfLeg(s.leg, L.route)];
      const near = stop ? meters(p, [stop.lng, stop.lat]) < 25 : false;
      if (along >= s.at - 20 || near) {
        st.stop = s.leg + 1;
        const nextStop = L.route.stops[stopOfLeg(s.leg + 1, L.route)];
        const last = !nextStop;
        const msg = L.t("nav.arrivedAt", { name: stop?.label || "" });
        speak(last ? `${msg}. ${L.t("nav.finished")}` : `${msg}. ${L.t("nav.nextStop", { name: nextStop.label })}`);
        if (last) setFinished(true);
        else {
          setNotice(msg);
          setTimeout(() => setNotice(null), 4000);
        }
      }
      break;
    }

    const nextIdx = steps.findIndex((s) => s.at > along + 4 && s.key !== "nav.m.depart");
    const next = nextIdx >= 0 ? steps[nextIdx] : null;
    const distTo = next ? next.at - along : 0;
    if (next && !next.arrive) {
      const marks = VOICE_AT[L.mode];
      for (let i = 0; i < marks.length; i++) {
        const id = `${nextIdx}:${i}`;
        if (distTo <= marks[i] && !st.spoken.has(id)) {
          for (let j = 0; j <= i; j++) st.spoken.add(`${nextIdx}:${j}`);
          const text = instruction(next, L.t);
          speak(i === marks.length - 1 ? text : `${L.t("nav.in", { d: sayDist(distTo) })}. ${text}`);
          break;
        }
      }
    }

    L.setMe(p, heading);
    if (!off) L.setLine(remainingLine(coords, proj));
    if (L.following) {
      camera.current?.easeTo({
        center: p,
        bearing: heading,
        pitch: 50,
        zoom: L.mode === "car" ? 16.5 : 17.5,
        padding: { top: 220, bottom: 260, left: 0, right: 0 },
        duration: 950,
      });
    }
    setView({ hasFix: true, at: Date.now(), along, next, after: nextIdx >= 0 ? steps[nextIdx + 1] || null : null, distTo });
  }

  const fixRef = useRef(onFix);
  useEffect(() => {
    fixRef.current = onFix;
  });

  // источник положения: GPS или демо
  useEffect(() => {
    if (demo) {
      const id = setInterval(() => {
        const g = live.current.geo;
        const st = S.current;
        st.simS = Math.min(g.total, st.simS + DEMO_SPEED[live.current.mode]);
        const { point, heading } = pointAt(g.coords, g.cum, st.simS);
        fixRef.current(point, heading, DEMO_SPEED[live.current.mode]);
      }, 1000);
      return () => clearInterval(id);
    }
    // ведём и в фоне: свернули приложение или погас экран — GPS и голос продолжают
    const { t: tt, mode: m } = live.current;
    return watchNavPosition((p, h, sp) => fixRef.current(p, h, sp), () => setDenied(true), { mode: m, text: { title: tt("nav.bgTitle"), body: tt("nav.bgBody") } });
  }, [demo]);

  // выход: голос замолкает, карта ровно, стрелка снова точка
  useEffect(() => {
    const st = S.current;
    const cam = camera;
    return () => {
      Speech.stop();
      live.current.setMe?.(st.lastPos, null);
      cam.current?.easeTo({ pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 600 });
    };
  }, [camera]);

  function toggleMute() {
    setMuted((m) => {
      const next = !m;
      try {
        localStorage.setItem(MUTE_KEY, next ? "1" : "0");
      } catch {
        /* хранилище недоступно */
      }
      if (next) Speech.stop();
      return next;
    });
  }

  const remaining = Math.max(0, geo.total - view.along);
  const remainingSec = geo.total > 0 ? route.data.duration * (remaining / geo.total) : 0;
  const eta = view.at ? new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(view.at + remainingSec * 1000)) : "—";
  const next = view.next;
  const NextIcon = next?.Icon;
  // до остановки ещё идти — пишем её название, а не «вы на месте»
  const toStop = !finished && next?.arrive ? route.stops[stopOfLeg(next.leg, route)]?.label : "";
  const AfterIcon = view.after?.Icon;
  const shadow = { shadowColor: "#000", shadowOpacity: c.dark ? 0.45 : 0.12, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 8 };
  const top = Math.max(12, insets.top);

  return (
    <>
      {/* плашка манёвра — всегда тёмная, как у навигаторов */}
      <EnterView entering={fromTop(-16)} style={[{ position: "absolute", top, left: 12, right: 12, gap: 8, paddingVertical: 14, paddingHorizontal: 16, borderRadius: RADIUS.card, backgroundColor: c.indigo }, shadow]}>
        {!view.hasFix ? (
          <Text style={{ ...FONT.display, fontSize: 28, lineHeight: 31, color: c.onDark }}>{t(denied ? "nav.geoDenied" : "nav.noGps")}</Text>
        ) : (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              {NextIcon && (
                <View style={{ width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.accent }}>
                  <NextIcon color={c.onDark} size={30} strokeWidth={2.4} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ ...FONT.display, fontSize: 28, lineHeight: 31, color: c.onDark }}>{next && !finished ? showDist(view.distTo) : ""}</Text>
                <Text numberOfLines={2} style={{ ...FONT.bold, fontSize: 15, color: c.onDark, opacity: 0.92 }}>
                  {toStop || instruction(next, t)}
                </Text>
              </View>
            </View>
            {view.after && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.18)", opacity: 0.8 }}>
                <Text style={{ ...FONT.bold, fontSize: 13, color: c.onDark }}>{t("nav.then")}</Text>
                <AfterIcon color={c.onDark} size={14} />
                <Text style={{ ...FONT.bold, fontSize: 13, color: c.onDark }}>{t(view.after.key, view.after.vars)}</Text>
              </View>
            )}
          </>
        )}
      </EnterView>

      {notice && !finished && (
        <View pointerEvents="none" style={{ position: "absolute", top: top + 150, left: 14, right: 14, alignItems: "center" }}>
          <EnterText entering={fromTop(-8)} exiting={fadeOut} style={[{ paddingVertical: 9, paddingHorizontal: 16, borderRadius: 999, overflow: "hidden", backgroundColor: c.accent, color: c.onDark, ...FONT.heavy, fontSize: 13, textAlign: "center" }, shadow]}>
            {notice}
          </EnterText>
        </View>
      )}

      {!following && (
        <View style={{ position: "absolute", bottom: above(98), left: 0, right: 0, alignItems: "center" }}>
          <Pressable onPress={() => setFollowing(true)} style={[{ flexDirection: "row", alignItems: "center", gap: 6, height: H.chip, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }, shadow]}>
            <Crosshair color={c.ink} size={16} />
            <Text style={{ ...FONT.heavy, fontSize: 13, color: c.ink }}>{t("nav.recenter")}</Text>
          </Pressable>
        </View>
      )}

      <EnterView entering={fromTop(16)} style={[{ position: "absolute", left: 12, right: 12, bottom: above(12), flexDirection: "row", alignItems: "center", gap: 10, padding: 12, paddingLeft: 16, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }, shadow]}>
        {finished ? (
          <>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Flag color={c.ink} size={16} />
              <Text style={{ ...FONT.heavy, fontSize: 17, color: c.ink }}>{t("nav.finished")}</Text>
            </View>
            <Pressable onPress={onExit} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: H.iconBtn, paddingHorizontal: 18, borderRadius: RADIUS.btn, backgroundColor: c.accent }}>
              <Check color={c.onDark} size={16} />
              <Text style={{ ...FONT.heavy, fontSize: 15, color: c.onDark }}>OK</Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={{ flex: 1 }}>
              <Text style={{ ...FONT.heavy, fontSize: 17, color: c.ink }}>{t("nav.arrival", { time: eta })}</Text>
              <Text style={{ ...FONT.bold, fontSize: 13, color: c.muted }}>
                {showDist(remaining)} · {fmtDuration(Math.max(1, Math.round(remainingSec / 60)))}
                {demo ? ` · ${t("nav.demo")}` : ""}
              </Text>
            </View>
            <Pressable onPress={toggleMute} accessibilityLabel={muted ? t("nav.voiceOn") : t("nav.voiceOff")} style={{ width: H.iconBtn, height: H.iconBtn, borderRadius: H.iconBtn / 2, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
              {muted ? <VolumeX color={c.ink} size={18} /> : <Volume2 color={c.ink} size={18} />}
            </Pressable>
            <Pressable onPress={onExit} style={{ height: H.iconBtn, paddingHorizontal: 18, justifyContent: "center", borderRadius: RADIUS.btn, backgroundColor: c.accent }}>
              <Text style={{ ...FONT.heavy, fontSize: 15, color: c.onDark }}>{t("nav.stop")}</Text>
            </Pressable>
          </>
        )}
      </EnterView>
    </>
  );
}
