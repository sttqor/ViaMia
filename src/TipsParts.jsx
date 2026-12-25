// Экран «Советы»: сцены стол / мечеть / базар с предметами и карточка «Советы» на главной.
// Рисунки — тонкая линия одной толщины, цвета только токенами (тёмная тема — сама).
import { useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { ChevronRight } from "lucide-react";
import { useSettings } from "./settings-context";
import { itemName, TIP_PLACES, TIPS } from "./tips-data.js";
import { useRotation } from "./tips-rotation.js";
import { BACKDROP, BIG, CARD_VIEW, CUE_MS, FLICK, FOCUS, HIT_R, ITEMS, SCENE_H, SCENE_W, SWIPE, TURN } from "./tips-scene.js";
import { TableModel } from "./table-models.jsx";
import { Q0, qTurn } from "./quat.js";
import "./Tips.css";

const EASE_OUT = [0.22, 1, 0.36, 1];
const FLY = { type: "spring", bounce: 0, duration: 0.6 };
const tipById = (id) => TIPS.find((x) => x.id === id);

// фон каждой сцены (юрта, мечеть, базар) — общий с телефоном
function Backdrop({ id }) {
  // вложенный svg обрезает рисунок по краю сцены: соседняя не вылезает сбоку, а предмет крутится без обрезки
  return (
    <svg width={SCENE_W} height={SCENE_H}>
      {BACKDROP[id].map(([Tag, cls, attrs], i) => (
        <Tag key={i} className={cls} {...attrs} />
      ))}
    </svg>
  );
}

// точка «на это можно нажать»: i — какой по счёту предмет, волна доходит до него позже
function Cue({ at: [x, y], i, n }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle className="cue-wave" r="3.2" style={{ animationDuration: `${CUE_MS}ms`, animationDelay: `${(CUE_MS / n) * i}ms` }} />
      <circle className="cue" r="3.2" />
    </g>
  );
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
        viewBox={`0 0 ${SCENE_W} ${SCENE_H}`}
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
        {place.items.map((it, i) => {
          const { x, y, sx, sy, dot } = ITEMS[it.id];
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
              aria-label={[it.word, itemName(it, t), label].filter(Boolean).join(" — ")}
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
              <motion.g initial={false} animate={{ scaleX: on ? BIG[it.id] : sx, scaleY: on ? BIG[it.id] : sy }} whileTap={sel ? undefined : { scaleX: sx * 0.95, scaleY: sy * 0.95 }} transition={FLY}>
                <circle className="hit" r={HIT_R} />
                <g className="art">
                  <TableModel id={it.id} q={on ? q : Q0} />
                </g>
              </motion.g>
              <motion.g initial={false} animate={{ opacity: on ? 0 : 1 }}>
                <Cue at={dot} i={i} n={place.items.length} />
              </motion.g>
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
            <span className="dastarkhan-word" lang="ky">{item.word}</span>
            {itemName(item, t) && <span className="dastarkhan-name">{itemName(item, t)}</span>}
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
    const land = () => setAt((a) => wrap(a + dir));
    if (reduce) land(); // без анимации: animate с duration 0 ставит сдвиг уже после land, и сцена перескакивает
    else animate(x, -dir * w, { duration: 0.34, ease: EASE_OUT }).then(land);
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
      <svg className="dastarkhan-art" viewBox={CARD_VIEW} aria-hidden="true">
        <Backdrop id={place.id} />
        {place.items.map((it) => {
          const { x, y, sx, sy } = ITEMS[it.id];
          return (
            <g key={it.id} className="table-item" transform={`translate(${x} ${y})`}>
              <g className="art" transform={`scale(${sx} ${sy})`}>
                <TableModel id={it.id} />
              </g>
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
