// Повороты рисунков на 360° во все стороны — кватернионы [x, y, z, w].
// Оси как на экране: x вправо, y вниз, z к зрителю. Поворот общий для всех частей предмета, поэтому они не разъезжаются.
export const Q0 = [0, 0, 0, 1];

export function qAxis(ax, ay, az, angle) {
  const s = Math.sin(angle / 2);
  return [ax * s, ay * s, az * s, Math.cos(angle / 2)];
}

export function qMul([ax, ay, az, aw], [bx, by, bz, bw]) {
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

function norm(q) {
  const l = Math.hypot(...q) || 1;
  return q.map((v) => v / l);
}

// палец вправо — передняя сторона уходит вправо; палец вниз — передняя сторона уходит вниз
export const qTurn = (q, dx, dy) => norm(qMul(qAxis(0, 1, 0, dx), qMul(qAxis(1, 0, 0, -dy), q)));

// плавно обратно к исходному виду (кратчайшим путём)
export function qHome(q, t) {
  const s = q[3] < 0 ? -1 : 1;
  return norm(q.map((v, i) => v * s * (1 - t) + Q0[i] * t));
}

// матрица 3×3 по строкам
export function qMat([x, y, z, w]) {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  ];
}

export const mApply = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
