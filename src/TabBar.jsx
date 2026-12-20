import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { BUMP_EVENT } from "./flyToRoute";
import "./TabBar.css";

// Нижняя панель в стиле iOS 26 (Liquid Glass):
// • стеклянная капсула, выбранная вкладка — «линза», которая перетекает между вкладками
// • можно зажать и вести пальцем по панели — линза едет за пальцем, выбор на отпускании
// • повторный тап по активной вкладке — прокрутка наверх
// • при прокрутке вниз панель сворачивается в кружок с текущей иконкой, вверх — разворачивается

const SPRING = { type: "spring", bounce: 0, duration: 0.3 };
const LAYOUT_SPRING = { type: "spring", bounce: 0, duration: 0.32 };
const DRAG_THRESHOLD = 6;
const TRACK_PAD = 4; // = padding у .tabbar-track и left у .tabbar-lens
const BUMP_SPRING = { type: "spring", bounce: 0, duration: 0.3 };
const RIPPLE = { duration: 0.5, ease: "easeOut" };

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function haptic() {
  // без касания пользователя браузер вибро блокирует и пишет ошибку в консоль
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    navigator.vibrate?.(8); // Android; iOS Safari вибро из браузера не даёт
  } catch {
    /* нет вибро */
  }
}

export function TabBar({ tabs, activeId, onSelect, onReselect, minimized, onExpand, label }) {
  const n = tabs.length;
  const activeIndex = Math.max(0, tabs.findIndex((t) => t.id === activeId));
  const ActiveIcon = tabs[activeIndex].Icon;

  const trackRef = useRef(null);
  const drag = useRef(null);
  const hoverRef = useRef(activeIndex);
  const prevTabW = useRef(0);

  const [tabW, setTabW] = useState(0);
  const [pressed, setPressed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [hoverIndex, setHoverIndex] = useState(activeIndex);

  // Позиция линзы и «жидкое» растяжение от скорости
  const x = useMotionValue(0);
  const velocity = useVelocity(x);
  const stretchRaw = useTransform(velocity, (v) => 1 + Math.min(Math.abs(v) / 3500, 0.28));
  const stretch = useSpring(stretchRaw, { stiffness: 600, damping: 30 });

  // «Приземление» миниатюры (см. FlyLayer): кружок «Маршрута» подпрыгивает, от него расходится кольцо
  const bump = useMotionValue(1);
  const [ripple, setRipple] = useState(0);
  useEffect(() => {
    let controls = null;
    let clear = null;
    const onBump = () => {
      haptic();
      setRipple((k) => k + 1);
      // убираем кольцо по таймеру: onAnimationComplete срабатывал не всегда,
      // и невидимое кольцо проигрывалось снова при сворачивании панели
      clearTimeout(clear);
      clear = setTimeout(() => setRipple(0), 600);
      controls?.stop();
      controls = animate(bump, 1.25, {
        duration: 0.1,
        ease: "easeOut",
        onComplete: () => {
          controls = animate(bump, 1, BUMP_SPRING);
        },
      });
    };
    window.addEventListener(BUMP_EVENT, onBump);
    return () => {
      window.removeEventListener(BUMP_EVENT, onBump);
      controls?.stop();
      clearTimeout(clear);
    };
  }, [bump]);

  const rippleRing =
    ripple > 0 ? (
      <motion.span
        key={ripple}
        className="tabbar-ripple"
        initial={{ scale: 1, opacity: 0.8 }}
        animate={{ scale: 1.65, opacity: 0 }}
        transition={RIPPLE}
        aria-hidden="true"
      />
    ) : null;

  // Ширина одной вкладки (ResizeObserver срабатывает и сразу после подписки)
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setTabW((el.clientWidth - TRACK_PAD * 2) / n));
    ro.observe(el);
    return () => ro.disconnect();
  }, [n, minimized]);

  // Линза едет к активной вкладке (при первом замере — прыжком, без анимации)
  useEffect(() => {
    if (!tabW || drag.current?.moved) return undefined;
    const target = activeIndex * tabW;
    if (prevTabW.current !== tabW) {
      prevTabW.current = tabW;
      x.set(target);
      return undefined;
    }
    const controls = animate(x, target, SPRING);
    return () => controls.stop();
  }, [activeIndex, tabW, x]);

  // Во время перетаскивания подсвечиваем вкладку под линзой
  useMotionValueEvent(x, "change", (v) => {
    if (!drag.current?.moved || !tabW) return;
    const i = clamp(Math.round(v / tabW), 0, n - 1);
    if (i !== hoverRef.current) {
      hoverRef.current = i;
      setHoverIndex(i);
      haptic();
    }
  });

  const indexAt = (clientX) => {
    const r = trackRef.current.getBoundingClientRect();
    return clamp(Math.floor((clientX - r.left - TRACK_PAD) / tabW), 0, n - 1);
  };

  const choose = (idx) => {
    const tab = tabs[idx];
    if (idx === activeIndex) onReselect?.(tab.id);
    else {
      haptic();
      onSelect(tab.id);
    }
  };

  function onPointerDown(e) {
    if (!tabW || (e.pointerType === "mouse" && e.button !== 0)) return;
    try {
      trackRef.current.setPointerCapture?.(e.pointerId);
    } catch {
      // указатель уже отпущен
    }
    const r = trackRef.current.getBoundingClientRect();
    drag.current = { id: e.pointerId, startX: e.clientX, left: r.left, moved: false };
    hoverRef.current = activeIndex;
    setPressed(true);
  }

  function onPointerMove(e) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.startX) < DRAG_THRESHOLD) return;
      d.moved = true;
      setHoverIndex(activeIndex);
      setDragging(true);
    }
    x.set(clamp(e.clientX - d.left - TRACK_PAD - tabW / 2, 0, (n - 1) * tabW));
  }

  function finish(e, cancelled) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    setPressed(false);
    setDragging(false);
    if (cancelled) {
      animate(x, activeIndex * tabW, SPRING);
      return;
    }
    const idx = d.moved ? clamp(Math.round(x.get() / tabW), 0, n - 1) : indexAt(e.clientX);
    animate(x, idx * tabW, SPRING);
    choose(idx);
  }

  const highlight = dragging ? hoverIndex : activeIndex;

  return (
    <div className={`tabbar-dock ${minimized ? "is-min" : ""}`}>
      <motion.nav
        layout
        transition={LAYOUT_SPRING}
        className="tabbar"
        style={{ borderRadius: 999 }} /* через style: так Motion не искажает скругление при layout-анимации */
        aria-label={label}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {minimized ? (
            <motion.button
              key="mini"
              layout="position"
              className="tabbar-mini"
              onClick={onExpand}
              aria-label={tabs[activeIndex].label}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.18 }}
            >
              <motion.span className="tabbar-bump" style={{ scale: bump }}>
                {rippleRing}
                <ActiveIcon size={24} strokeWidth={2.1} />
              </motion.span>
            </motion.button>
          ) : (
            <motion.div
              key="full"
              ref={trackRef}
              className="tabbar-track"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={(e) => finish(e, false)}
              onPointerCancel={(e) => finish(e, true)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              {tabW > 0 && (
                <motion.div
                  className={`tabbar-lens ${pressed ? "is-pressed" : ""}`}
                  style={{ width: tabW, x, scaleX: stretch }}
                  animate={{ scale: pressed ? 1.12 : 1 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.28 }}
                  aria-hidden="true"
                />
              )}
              {tabs.map((tab, i) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`tabbar-item ${i === highlight ? "is-on" : ""} ${tab.accent ? "is-accent" : ""}`}
                  aria-current={i === activeIndex ? "page" : undefined}
                  // мышь и палец обрабатываются через pointer-события выше,
                  // а click с detail === 0 — это Enter/Space с клавиатуры
                  onClick={(e) => {
                    if (e.detail === 0) choose(i);
                  }}
                >
                  {tab.accent ? (
                    // выделенная вкладка (маршрут) — иконка в терракотовом кружке
                    <motion.span className="tabbar-bump" style={{ scale: bump }}>
                      {rippleRing}
                      <i className="tabbar-accent-icon" data-fly-target="route">
                        <tab.Icon size={20} strokeWidth={2.4} />
                      </i>
                    </motion.span>
                  ) : (
                    <tab.Icon size={24} strokeWidth={i === highlight ? 2.3 : 1.9} />
                  )}
                  <span>{tab.label}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>
    </div>
  );
}
