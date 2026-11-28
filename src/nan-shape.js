// Форма нана для модели на дастархане: неровный край, как у слепленной руками лепёшки,
// наколы штампа (чекич) кольцами в середине и чёрный тмин (сепкил) на пышном борту.
const TAU = Math.PI * 2;
const f = (v) => v.toFixed(2);

// замкнутый плавный контур: радиус немного «гуляет»
function blob(r, amp) {
  const n = 28;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const k = r + amp * (0.6 * Math.sin(a * 5 + 0.7) + 0.4 * Math.sin(a * 3 + 2));
    return [Math.cos(a) * k, Math.sin(a) * k];
  });
  const mid = (p, q) => `${f((p[0] + q[0]) / 2)} ${f((p[1] + q[1]) / 2)}`;
  return `M${mid(pts[n - 1], pts[0])}${pts.map((p, i) => `Q${f(p[0])} ${f(p[1])} ${mid(p, pts[(i + 1) % n])}`).join("")}Z`;
}

const ring = (count, r, turn = 0) =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * TAU + turn;
    return [f(Math.cos(a) * r), f(Math.sin(a) * r)];
  });

export const NAN = {
  edge: blob(30, 1.4),
  middle: blob(16.5, 0.7),
  holes: [["0", "0"], ...ring(6, 5), ...ring(11, 9.5, 0.2), ...ring(16, 13.5)],
  // семена по золотому углу — выглядят рассыпанными, а не по линейке
  seeds: Array.from({ length: 24 }, (_, i) => {
    const a = i * 2.39996;
    const r = 19.5 + ((i * 7) % 8);
    return [f(Math.cos(a) * r), f(Math.sin(a) * r), f((a * 180) / Math.PI + 90 + ((i * 37) % 50) - 25)];
  }),
};
