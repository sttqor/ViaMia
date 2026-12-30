import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useSettings } from "../settings-context";
import { EASE_OUT } from "./shared";
import { CityButton } from "../CityPick.jsx";
import "./ModeScreen.css";

// «Сам | С гидом» — две страницы рядом: листаются пальцем по экрану или нажатием на заголовок.
// p — где мы между ними (0 — сам, 1 — с гидом, дробное — палец ведёт). Прокрутка у окна одна, поэтому
// каждая страница помнит своё место, а пока едем, окно плавно переходит от одного к другому:
// заголовок вырастает и тает вслед за пальцем. Разделы приложения переключает только таб-бар.
const SWIPE = 0.2; // доля ширины, после которой страница переключается
const FLICK = 0.5; // или быстрый мах, px/мс
const EDGE = 24; // у края экрана — системный жест «назад»
const SETTLE = { duration: 0.34, ease: EASE_OUT };
const modeAt = (i) => (i ? "guided" : "self");
// у этих мест свой жест вбок
const OWN_GESTURE = ".h-scroll, input, textarea, .place-menu-list, .maplibregl-map";

export function ModeScreen({ head, self, guided }) {
  const { travelMode, setTravelMode } = useSettings();
  const reduce = useReducedMotion();
  const idx = travelMode === "guided" ? 1 : 0;
  const p = useMotionValue(idx);
  const track = useRef(null);
  const panes = useRef([null, null]);
  const pos = useRef([0, 0]);
  const cur = useRef(idx);
  const moving = useRef(false);
  const drag = useRef(null);
  const swiped = useRef(false);
  const anim = useRef(null);

  const apply = useCallback((v) => {
    if (!moving.current) return;
    const k = Math.min(1, Math.max(0, v));
    const s = Math.round(pos.current[0] * (1 - k) + pos.current[1] * k);
    const w = track.current.clientWidth;
    window.scrollTo(0, s);
    panes.current.forEach((el, i) => {
      el.style.transform = `translate3d(${(i - v) * w}px, ${s - pos.current[i]}px, 0)`;
    });
  }, []);

  // показать обе страницы; высоту держим с запасом, чтобы браузер не сбил прокрутку
  const begin = useCallback(() => {
    if (moving.current) return;
    moving.current = true;
    const el = track.current;
    el.style.minHeight = "200000px";
    el.classList.add("is-moving");
    const around = document.documentElement.scrollHeight - el.offsetHeight;
    const heights = panes.current.map((x) => x.offsetHeight);
    pos.current = pos.current.map((y, i) => Math.min(y, Math.max(0, around + heights[i] - window.innerHeight)));
    el.style.minHeight = `${Math.max(...heights, Math.max(...pos.current) + window.innerHeight)}px`;
    apply(p.get());
  }, [apply, p]);

  // снова обычная страница: одна панель, своя высота
  const rest = useCallback((el, kids) => {
    moving.current = false;
    el.classList.remove("is-moving");
    el.style.minHeight = "";
    kids.forEach((x) => {
      x.style.transform = "";
    });
  }, []);

  const settle = useCallback((to) => {
    anim.current?.stop();
    anim.current = animate(p, to, {
      ...(reduce ? { duration: 0 } : SETTLE),
      onComplete: () => {
        if (!moving.current) return;
        apply(to);
        rest(track.current, panes.current);
        window.scrollTo(0, pos.current[to]);
      },
    });
  }, [apply, p, reduce, rest]);

  useEffect(() => p.on("change", apply), [p, apply]);
  useEffect(() => {
    const onScroll = () => {
      if (!moving.current) pos.current[cur.current] = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // экран убрали посреди анимации: refs уже пустые, а её последний кадр ещё может прийти
  useLayoutEffect(() => {
    const el = track.current;
    const kids = [...panes.current];
    return () => {
      anim.current?.stop();
      if (moving.current) rest(el, kids);
      p.jump(cur.current);
    };
  }, [p, rest]);

  // режим сменили (палец отпустили или нажали переключатель) — доезжаем до него
  useLayoutEffect(() => {
    if (cur.current === idx) return;
    cur.current = idx;
    begin();
    settle(idx);
  }, [idx, begin, settle]);

  const onDown = (e) => {
    swiped.current = false;
    if (!e.isPrimary || e.button > 0 || e.target.closest(OWN_GESTURE)) return;
    if (e.pointerType === "touch" && (e.clientX < EDGE || e.clientX > window.innerWidth - EDGE)) return;
    drag.current = { x: e.clientX, y: e.clientY, lx: e.clientX, t: e.timeStamp, v: 0, on: false };
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        drag.current = null; // это прокрутка страницы
        return;
      }
      if (Math.abs(dx) <= 8) return;
      d.on = true;
      anim.current?.stop();
      begin();
      d.p = p.get();
      d.x = e.clientX;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // указатель уже отпущен
      }
      return;
    }
    const raw = d.p - dx / track.current.clientWidth;
    p.set(raw < 0 ? raw * 0.2 : raw > 1 ? 1 + (raw - 1) * 0.2 : raw); // у края — тянется туго
    d.v = (e.clientX - d.lx) / Math.max(1, e.timeStamp - d.t);
    d.lx = e.clientX;
    d.t = e.timeStamp;
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    swiped.current = true; // клик после смахивания не должен открыть карточку
    const gone = p.get() - cur.current;
    let to = cur.current;
    if (gone > SWIPE || d.v < -FLICK) to = 1;
    else if (gone < -SWIPE || d.v > FLICK) to = 0;
    if (to === cur.current) settle(to);
    else setTravelMode(modeAt(to));
  };

  return (
    <div
      className="gyg-scroll mode-screen"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => {
        if (!swiped.current) return;
        swiped.current = false;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      {head(p)}
      <div ref={track} className="mode-track">
        {[self, guided].map((content, i) => (
          <div
            key={modeAt(i)}
            ref={(el) => {
              panes.current[i] = el;
            }}
            className={`mode-pane ${i === idx ? "is-on" : ""}`}
            inert={i !== idx}
          >
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}

// заголовок слева вверху: «Без гида» перетекает в «С гидом»; нажатие — другая страница, точки — что их две
export function ModeTitle({ p }) {
  const { t, travelMode, setTravelMode } = useSettings();
  const on = travelMode === "guided" ? 1 : 0;
  return (
    <div className="mode-bar">
      <h1>
        <button type="button" className="mode-heads letter-title" title={t(on ? "mode.alone" : "mode.guided")} onClick={() => setTravelMode(modeAt(1 - on))}>
          {["mode.alone", "mode.guided"].map((key, i) => (
            <ModeHead key={key} p={p} i={i} active={i === on}>{t(key)}</ModeHead>
          ))}
        </button>
      </h1>
      <span className="mode-side">
        <CityButton />
        <span className="mode-dots" aria-hidden="true">
          <i className={on ? "" : "is-on"} />
          <i className={on ? "is-on" : ""} />
        </span>
      </span>
    </div>
  );
}

// шапка одной из двух страниц (i): обе лежат на одном месте, видна та, что ближе
export function ModeHead({ p, i, active, children }) {
  const opacity = useTransform(p, (v) => Math.max(0, 1 - Math.abs(i - v) * 1.7));
  const scale = useTransform(p, (v) => 1 - Math.min(1, Math.abs(i - v)) * 0.3);
  const y = useTransform(p, (v) => (i - v) * 18);
  return (
    <motion.div className="mode-head" style={{ opacity, scale, y }} aria-hidden={!active}>
      {children}
    </motion.div>
  );
}
