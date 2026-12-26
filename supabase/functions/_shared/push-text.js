// Тексты push по типу события (booking_events.kind). Тест — supabase/functions/push-text.test.mjs.
// Языки — все языки приложения (push-words.js), неизвестный → en.
import { WORDS } from "./push-words.js";

const left = (text, p) => text.replace("{n}", p.left ?? 1);
const tourDate = (w, p) => `${p.tour || w.tour} · ${p.date || ""}`;
const tourGuests = (w, p) => `${tourDate(w, p)}${p.time ? `, ${p.time}` : ""} · ${w.guests}: ${p.guests ?? 1}`;
const chatText = (w, p) => (p.name ? `${p.name}: ` : "") + (p.text || "");

const BODY = {
  new: tourGuests,
  // агентство молчит: напоминание ему и, со вторым напоминанием, — админу (08-request-flow.sql)
  reminder: (w, p) => `${left(w.reminderText, p)}. ${tourDate(w, p)}`,
  stale: (w, p) => `${p.agency || w.agency}: ${tourDate(w, p)}. ${left(w.staleText, p)}`,
  // админу: у агентства нет кабинета — передать заявку агентству
  lead: (w, p) => `${p.name || ""} ${p.contact || ""} → ${p.agency || w.agency}: ${tourDate(w, p)} · ${w.guests}: ${p.guests ?? 1}`,
  cancelled: tourDate,
  confirmed: (w, p) => `${tourDate(w, p)}. ${w.confirmedText}`,
  declined: (w, p) => p.reason || p.tour || "",
  expired: (w, p) => `${p.tour || w.tour}: ${w.expiredText}`,
  done: (w, p) => `${w.doneText}: ${p.tour || ""}`,
  updated: tourDate,
  paid: tourDate,
  // админу: деньги списаны, а бронь не засчитать
  refund: (w, p) => `${p.amount || ""} ${p.currency || ""} · ${w.booking} ${p.code || ""} · ${w.payment} ${p.payment || ""}`,
  message: chatText,
  // гиду
  assigned: tourGuests,
  guide_message: chatText,
};

export function pushLang(lang) {
  return WORDS[lang] ? lang : "en";
}

// { title, body } или null, если тип неизвестен
export function pushText(kind, payload, lang) {
  const words = WORDS[pushLang(lang)];
  if (!BODY[kind]) return null;
  const body = String(BODY[kind](words, payload || {})).trim().replace(/\s·\s*$/, "");
  return { title: words[kind], body: body.slice(0, 180) };
}

// куда открыть приложение по нажатию
export function pushUrl(event, code) {
  // агентству, админу и гиду — их кабинет (открывается с главной), не билет туриста
  if (event.to_agency || ["lead", "stale", "refund", "assigned", "guide_message"].includes(event.kind)) return "/";
  return code ? `/?ticket=${encodeURIComponent(code)}` : "/";
}
