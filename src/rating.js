// оценка-ползунок из пяти юрт: общее для сайта (Reviews.jsx) и телефона (mobile/lib/Reviews.js)
export const YURTS = [1, 2, 3, 4, 5];

// какая юрта под пальцем (1…5); палец за краем — крайняя
export const rateAt = (x, width) => Math.min(5, Math.max(1, Math.ceil((x / width) * 5) || 1));

// волна: юрта под пальцем приподнята, соседние — чуть-чуть; палец отпустили — все на месте
export const yurtLift = (n, value, dragging) => {
  const far = dragging ? Math.abs(n - value) : 5;
  return far === 0 ? { scale: 1.35, y: -10 } : far === 1 ? { scale: 1.12, y: -3 } : { scale: 1, y: 0 };
};
