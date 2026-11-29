// Поворот открытого предмета «Советов» пальцем на 360°: один кватернион на весь предмет.
// Без JSX и DOM — им пользуется телефон (mobile/lib/tips/TipPlaces.js).
// shortcut: на сайте пока своя копия в TipsParts.jsx (useRotation) — заменить импортом, когда разрешат править TipsParts.jsx.
import { useEffect, useRef, useState } from "react";
import { Q0, qHome, qTurn } from "./quat.js";
import { SPIN_MS } from "./tips-scene.js";

const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const easeOut = (p) => 1 - (1 - p) ** 3;

export function useRotation() {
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
  // один оборот после вылета: видно, что предмет объёмный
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
  // отпустил на ходу — докручивается и плавно останавливается; vx, vy — радиан за кадр 16 мс
  const coast = (vx, vy) =>
    run(() => {
      vx *= 0.93;
      vy *= 0.93;
      put(qTurn(cur.current, vx, vy));
      return Math.abs(vx) + Math.abs(vy) > 1e-4;
    });
  // обратно на стол лицом к нам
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
