// uuid v4 на устройстве: повтор отправки идёт с тем же id, и база не создаёт вторую строку.
// getRandomValues, а не randomUUID: его нет в Hermes (mobile/index.js) и на страницах без https.
export function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
