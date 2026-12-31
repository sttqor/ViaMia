// @ts-check
// Контакт в заявке: телефон любой страны, @ник в Telegram или почта (сайт и телефон).
import { formatPhone, OPERATOR_PREFIXES } from "./phone.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NICK = /^(?:@|(?:https?:\/\/)?t\.me\/)([a-z]\w{4,31})$/i;
const PHONE = /^[+\d\s().-]+$/;
const local = (/** @type {string} */ d) => d.length === 9 && OPERATOR_PREFIXES.some((p) => d.startsWith(p));

// Как хранить: «+996 (555) 12-34-56», «+4915112345678», «@nick», «a@b.de». null — по такому контакту не связаться.
// Код страны не угадываем: без него понимаем только кыргызский мобильный.
/** @param {string | null | undefined} raw @returns {string | null} */
export function readContact(raw) {
  const s = String(raw || "").trim();
  if (EMAIL.test(s)) return s;
  const nick = NICK.exec(s);
  if (nick) return `@${nick[1]}`;
  if (!PHONE.test(s)) return null;
  const all = s.replace(/\D/g, "");
  if (local(all.replace(/^0/, ""))) return formatPhone(`+996${all.replace(/^0/, "")}`);
  const d = s.startsWith("+") ? all : all.startsWith("00") ? all.slice(2) : all.startsWith("996") ? all : "";
  if (d.startsWith("996")) return d.length === 12 ? formatPhone(`+${d}`) : null;
  return d.length >= 8 && d.length <= 15 && !d.startsWith("0") ? `+${d}` : null;
}

// Пока набирают: маска только у номера с +996, чужой код страны не трогаем
/** @param {string} v */
export const typeContact = (v) => (/^\s*\+?996/.test(v) && PHONE.test(v) ? formatPhone(v) : v);
