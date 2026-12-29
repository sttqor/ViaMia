// 1.0.10 новее 1.0.9: сравниваем числами, не строками. Нет одной из версий — не старая.
export function isOlder(version, min) {
  if (!version || !min) return false;
  const [a, b] = [version, min].map((v) => String(v).split(".").map(Number));
  const i = [0, 1, 2].find((k) => (a[k] || 0) !== (b[k] || 0));
  return i !== undefined && (a[i] || 0) < (b[i] || 0);
}
