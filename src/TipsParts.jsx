// Экран «Советы»: сцены стол / мечеть / базар с предметами и карточка «Советы» на главной.
// Рисунки — тонкая линия одной толщины, цвета только токенами (тёмная тема — сама).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { ChevronRight } from "lucide-react";
import { useSettings } from "./settings-context";
import { TIP_PLACES, TIPS } from "./tips-data.js";
import { TableModel } from "./table-models.jsx";
import { Q0, qHome, qTurn } from "./quat.js";
import "./Tips.css";

const EASE_OUT = [0.22, 1, 0.36, 1];
const FLY = { type: "spring", bounce: 0, duration: 0.6 };
const tipById = (id) => TIPS.find((x) => x.id === id);

// ── места (стол, мечеть, базар): фон-сцена, предметы — кнопки, совет появляется снизу
const ITEM_POS = {
  tor: [160, 22], teapot: [70, 98], bread: [160, 100], plate: [250, 100], piala: [112, 158], hands: [208, 160],
  kumgan: [62, 146], scarf: [100, 66], camera: [222, 66], rug: [160, 124], shoes: [256, 164],
  scales: [72, 98], melon: [146, 108], money: [252, 120], phone: [200, 103],
};
const LABEL_DY = {
  tor: 28, teapot: 30, bread: 34, plate: 42, piala: 26, hands: 30,
  kumgan: 30, scarf: 24, camera: 24, rug: 47, shoes: 28,
  scales: 46, melon: 38, money: 34, phone: 41,
};

// навес ларька: волнистый край из 8 фестонов
const AWNING_W = 292 / 8;
const AWNING = `M14 38V18Q14 10 22 10H298Q306 10 306 18V38${Array.from(
  { length: 8 },
  (_, i) => `Q${(306 - AWNING_W * (i + 0.5)).toFixed(1)} 50 ${(306 - AWNING_W * (i + 1)).toFixed(1)} 38`,
).join("")}Z`;
// каждая вторая полоса навеса — терракотовая
const AWNING_STRIPES = Array.from({ length: 4 }, (_, k) => {
  const x0 = 14 + AWNING_W * (k * 2 + 1);
  const x1 = x0 + AWNING_W;
  return `M${x0.toFixed(1)} 10H${x1.toFixed(1)}V38Q${((x0 + x1) / 2).toFixed(1)} 50 ${x0.toFixed(1)} 38Z`;
}).join("");

// фон каждой сцены — тем же тонким контуром, что скатерть
function Backdrop({ id }) {
  if (id === "mosque") {
    return (
      <>
        <path className="cloth" d="M24 204V96C24 52 92 26 160 14C228 26 296 52 296 96V204Z" />
        <path className="cloth-inner" d="M36 194V98C36 62 98 38 160 27C222 38 284 62 284 98V194Z" />
      </>
    );
  }
  if (id === "bazaar") {
    return (
      <>
        <path className="cloth-inner" d="M24 40V106M296 40V106" />
        <path className="cloth" d={AWNING} />
        <path className="awning" d={AWNING_STRIPES} />
        <path className="cloth-edge" d={AWNING} />
        {/* прилавок: столешница в перспективе и передняя стенка — товары стоят на столешнице */}
        <path className="counter-top" d="M14 132 36 104H284L306 132Z" />
        <rect className="cloth" x="14" y="132" width="292" height="70" rx="6" />
        <path className="cloth-inner" d="M26 146H294" />
      </>
    );
  }
  return (
    <>
      <rect className="cloth" x="14" y="36" width="292" height="164" rx="28" />
      <rect className="cloth-inner" x="24" y="46" width="272" height="144" rx="20" />
    </>
  );
}

// выбранный предмет вылетает в центр стола и растёт, остальное гаснет; тап по нему или по столу — назад
const FOCUS = { x: 160, y: 104 };
const BIG = {
  tor: 1.8, teapot: 2.5, bread: 2.6, plate: 2.6, piala: 4, hands: 3.6,
  kumgan: 2.6, scarf: 2.6, camera: 3, rug: 2, shoes: 3,
  scales: 2.5, melon: 2.8, money: 2.6, phone: 2.6,
}; // крупно, но в пределах сцены

// открытый предмет — тот же рисунок, его крутят пальцем на 360° в любую сторону
const TURN = 0.012; // радиан на пиксель
const SPIN_MS = 1600; // один оборот после вылета: видно, что предмет объёмный
const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const easeOut = (p) => 1 - (1 - p) ** 3;

function useRotation() {
  const [q, setQ] = useState(Q0);
  const cur = useRef(Q0);
  const raf = useRef(0);
  const put = (v) => {
    cur.current = v;
    setQ(v);
  };
  const stop = () => cancelAnimationFrame(raf.current);
  // покадрово, пока step не вернёт false
  const run = (step) => {
    stop();
    const t0 = performance.now();
    const tick = (now) => {
      if (step(now - t0) !== false) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  const spin = (delay) => {
    let done = 0;
    run((ms) => {
      const p = Math.min(1, Math.max(0, (ms - delay) / SPIN_MS));
      const a = easeInOut(p) * Math.PI * 2;
      put(qTurn(cur.current, a - done, 0));
      done = a;
      return p < 1;
    });
  };
  // отпустил на ходу — докручивается и плавно останавливается
  const coast = (vx, vy) =>
    run(() => {
      vx *= 0.93;
      vy *= 0.93;
      put(qTurn(cur.current, vx, vy));
      return Math.abs(vx) + Math.abs(vy) > 1e-4;
    });
  const home = () => {
    const from = cur.current;
    run((ms) => {
      const p = Math.min(1, ms / 450);
      put(qHome(from, easeOut(p)));
      return p < 1;
    });
  };
  useEffect(() => {
    const r = raf;
    return () => cancelAnimationFrame(r.current);
  }, []);
  return { q, cur, put, stop, spin, coast, home };
}

// x — сдвиг сцен в пикселях, off — место этой сцены (−1, 0, 1), view — окно, где они едут
function Place({ place, onFocus, x, off, view }) {
  const { t, loc } = useSettings();
  const reduce = useReducedMotion();
  const [sel, setSel] = useState(null);
  const { q, cur, put, stop, spin, coast, home } = useRotation();
  const drag = useRef(null);
  const moved = useRef(false);
  const item = place.items.find((x) => x.id === sel);
  const tip = item ? loc(tipById(item.tip)) : null;
  const about = loc(place.about);
  // текст о месте стоит на месте, пока сцена едет: прошлый тает, новый вырастает вслед за пальцем
  const from = useTransform(x, (v) => off + v / (view.current?.clientWidth || 1));
  const aboutX = useTransform(x, (v) => -(off * (view.current?.clientWidth || 0) + v));
  const aboutOpacity = useTransform(from, (o) => Math.max(0, 1 - Math.abs(o) * 1.7));
  const titleScale = useTransform(from, (o) => 1 - Math.min(1, Math.abs(o)) * 0.35);
  const titleY = useTransform(from, (o) => o * 22);

  const close = () => {
    setSel(null);
    onFocus(false);
    home(); // обратно на стол лицом к нам
  };
  const pick = (it) => {
    if (sel === it.id) return close();
    setSel(it.id);
    onFocus(true);
    stop();
    put(Q0);
    if (!reduce) spin(350);
  };

  const onDown = (e) => {
    if (!sel) return;
    stop();
    drag.current = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp, vx: 0, vy: 0 };
    moved.current = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // указатель уже отпущен — крутим без захвата
    }
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    if (!moved.current && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
    moved.current = true;
    const dx = (e.clientX - d.x) * TURN;
    const dy = (e.clientY - d.y) * TURN;
    put(qTurn(cur.current, dx, dy));
    const dt = Math.max(8, e.timeStamp - d.t);
    d.vx = (dx / dt) * 16;
    d.vy = (dy / dt) * 16;
    d.x = e.clientX;
    d.y = e.clientY;
    d.t = e.timeStamp;
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d && moved.current && Math.abs(d.vx) + Math.abs(d.vy) > 0.01) coast(d.vx, d.vy);
  };

  return (
    <section className={`dastarkhan ${sel ? "is-focus" : ""}`}>
      <svg
        className="dastarkhan-art"
        viewBox="0 0 320 214"
        role="group"
        aria-label={t(place.title)}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        // тап, а не поворот, — вернуть предмет на стол
        onClick={() => sel && !moved.current && close()}
        onKeyDown={(e) => e.key === "Escape" && sel && close()}
      >
        <motion.g initial={false} animate={{ opacity: sel ? 0 : 1 }} transition={FLY}>
          <Backdrop id={place.id} />
        </motion.g>
        {place.items.map((it) => {
          const [x, y] = ITEM_POS[it.id];
          const on = sel === it.id;
          const hidden = sel && !on;
          const label = loc(tipById(it.tip)).title;
          return (
            <motion.g
              key={it.id}
              className={`table-item ${on ? "is-on" : ""}`}
              style={{ pointerEvents: hidden ? "none" : "auto" }}
              initial={false}
              animate={on ? { x: FOCUS.x, y: FOCUS.y, opacity: 1 } : { x, y, opacity: hidden ? 0 : 1 }}
              transition={FLY}
              role="button"
              tabIndex={hidden ? -1 : 0}
              aria-pressed={on}
              aria-label={`${it.word} — ${label}`}
              onClick={(e) => {
                if (sel) return;
                e.stopPropagation();
                pick(it);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  pick(it);
                }
              }}
            >
              {/* рост — отдельной группой: у неё центр в самом предмете, сдвиг выше не мешает */}
              <motion.g initial={false} animate={{ scale: on ? BIG[it.id] : 1 }} whileTap={sel ? undefined : { scale: 0.95 }} transition={FLY}>
                <circle className="hit" r="34" />
                <g className="art">
                  <TableModel id={it.id} q={on ? q : Q0} />
                </g>
              </motion.g>
              <motion.text className="word" y={LABEL_DY[it.id]} textAnchor="middle" initial={false} animate={{ opacity: on ? 0 : 1 }}>
                {it.word}
              </motion.text>
            </motion.g>
          );
        })}
      </svg>
      <AnimatePresence mode="wait" initial={false}>
        {tip ? (
          <motion.div
            key={tip.id}
            className="dastarkhan-tip"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ ...FLY, delay: 0.08 }}
          >
            <span className="dastarkhan-word">{item.word}</span>
            <b>{tip.title}</b>
            <p>{tip.text}</p>
          </motion.div>
        ) : (
          <motion.div key="about" className="dastarkhan-about" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div style={{ x: aboutX, opacity: aboutOpacity }}>
              <p className="dastarkhan-hint muted t-sm">{t(place.hint)}</p>
              <motion.h2 style={{ scale: titleScale, y: titleY }}>{about.title}</motion.h2>
              <p>{about.text}</p>
              <ul>
                {about.rules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

// стол, мечеть, базар — сцена смахивается пальцем (или мышью) влево и вправо, по кругу.
// Пока предмет открыт и крутится, сцена не листается.
const SWIPE = 0.2; // доля ширины, после которой сцена переключается
const FLICK = 0.5; // или быстрый мах, px/мс
const wrap = (i) => ((i % TIP_PLACES.length) + TIP_PLACES.length) % TIP_PLACES.length;

export function TipPlaces() {
  const { t } = useSettings();
  const reduce = useReducedMotion();
  const [at, setAt] = useState(0); // какая сцена стоит в центре
  const [head, setHead] = useState(0); // точки — сразу на ту, куда едем
  const [locked, setLocked] = useState(false);
  const view = useRef(null);
  const drag = useRef(null);
  const swiped = useRef(false);
  const x = useMotionValue(0);

  // новая сцена встала в центр — сдвиг обнуляем до отрисовки, без мигания
  useLayoutEffect(() => x.set(0), [at, x]);

  const slide = (dir) => {
    const w = view.current?.clientWidth || 1;
    setHead(wrap(at + dir));
    animate(x, -dir * w, { duration: reduce ? 0 : 0.34, ease: EASE_OUT }).then(() => setAt((a) => wrap(a + dir)));
  };

  const onDown = (e) => {
    if (locked) return;
    drag.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, lx: e.clientX, v: 0, on: false };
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
      try {
        view.current.setPointerCapture(e.pointerId);
      } catch {
        // указатель уже отпущен
      }
    }
    d.dx = dx;
    x.set(dx);
    const dt = Math.max(1, e.timeStamp - d.t);
    d.v = (e.clientX - d.lx) / dt;
    d.lx = e.clientX;
    d.t = e.timeStamp;
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    swiped.current = true; // клик после смахивания не должен открыть предмет
    const w = view.current?.clientWidth || 1;
    const dx = d.dx || 0;
    if (dx < -w * SWIPE || d.v < -FLICK) slide(1);
    else if (dx > w * SWIPE || d.v > FLICK) slide(-1);
    else animate(x, 0, { type: "spring", bounce: 0, duration: 0.3 });
  };

  const go = (i) => {
    if (i === head || locked) return;
    slide(wrap(i - at) === 1 ? 1 : -1);
  };

  return (
    <>
      <div className="places-head">
        <div className="place-dots">
          {TIP_PLACES.map((p, i) => (
            <button key={p.id} type="button" className={i === head ? "is-on" : ""} aria-label={t(p.title)} aria-current={i === head} onClick={() => go(i)} />
          ))}
        </div>
      </div>
      <div
        ref={view}
        className={`places ${locked ? "is-locked" : ""}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClickCapture={(e) => {
          if (!swiped.current) return;
          swiped.current = false;
          e.stopPropagation();
          e.preventDefault();
        }}
      >
        {TIP_PLACES.map((p, i) => {
          let off = wrap(i - at);
          if (off > TIP_PLACES.length / 2) off -= TIP_PLACES.length; // соседи слева и справа — по кругу
          return (
            <motion.div key={p.id} className="place" style={{ x, left: `${off * 100}%` }} inert={off !== 0}>
              <Place place={p} onFocus={setLocked} x={x} off={off} view={view} />
            </motion.div>
          );
        })}
      </div>
    </>
  );
}

// ── карточка на главной: стол с предметами, тап — экран «Советы»
export function TipsCard({ onOpen }) {
  const { t } = useSettings();
  const place = TIP_PLACES[0];
  return (
    <motion.button
      type="button"
      className="tips-card"
      onClick={onOpen}
      whileTap={{ scale: 0.98 }}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
    >
      <span className="tips-card-head">
        <b>{t("tips.title")}</b>
        <span className="muted t-sm">{t("tips.subtitle")}</span>
      </span>
      <svg className="dastarkhan-art" viewBox="0 0 320 214" aria-hidden="true">
        <Backdrop id={place.id} />
        {place.items.map((it) => {
          const [x, y] = ITEM_POS[it.id];
          return (
            <g key={it.id} className="table-item" transform={`translate(${x} ${y})`}>
              <g className="art">
                <TableModel id={it.id} />
              </g>
              <text className="word" y={LABEL_DY[it.id]} textAnchor="middle">
                {it.word}
              </text>
            </g>
          );
        })}
      </svg>
      <span className="tips-card-go">
        {t(place.hint)} <ChevronRight size={16} />
      </span>
    </motion.button>
  );
}
