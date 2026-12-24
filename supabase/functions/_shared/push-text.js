// Тексты push по типу события (booking_events.kind). Тест — supabase/functions/push-text.test.mjs.
// Языки: ru и en; ky/kk/uz → ru, остальные → en (как fallbackOf в src/i18n.js).

const TEXT = {
  ru: {
    new: ["Новая заявка", (p) => `${p.tour || "Тур"} · ${p.date || ""}${p.time ? `, ${p.time}` : ""} · гостей: ${p.guests ?? 1}`],
    // агентство молчит: напоминание ему и, со вторым напоминанием, — админу (08-request-flow.sql)
    reminder: ["Турист ждёт ответа", (p) => `Заявка сгорит через ${p.left ?? 1} ч. ${p.tour || "Тур"} · ${p.date || ""}`],
    stale: ["Агентство не отвечает", (p) => `${p.agency || "Агентство"}: ${p.tour || "тур"} · ${p.date || ""}. Сгорит через ${p.left ?? 1} ч`],
    // админу: у агентства нет кабинета — передать заявку агентству
    lead: ["Заявка для агентства без кабинета", (p) => `${p.name || ""} ${p.contact || ""} → ${p.agency || "агентство"}: ${p.tour || "тур"} · ${p.date || ""} · гостей: ${p.guests ?? 1}`],
    cancelled: ["Заявку отменили", (p) => `${p.tour || "Тур"} · ${p.date || ""}`],
    confirmed: ["Бронь подтверждена", (p) => `${p.tour || "Тур"} · ${p.date || ""}. Детали — в билете`],
    declined: ["Агентство отклонило заявку", (p) => p.reason || p.tour || ""],
    expired: ["Заявка без ответа", (p) => `${p.tour || "Тур"}: агентство не ответило за 24 ч`],
    done: ["Тур состоялся", (p) => `Спасибо, что были с нами: ${p.tour || ""}`],
    updated: ["Детали поездки изменились", (p) => `${p.tour || "Тур"} · ${p.date || ""}`],
    paid: ["Бронь оплачена", (p) => `${p.tour || "Тур"} · ${p.date || ""}`],
    // админу: деньги списаны, а бронь не засчитать
    refund: ["Нужен возврат денег", (p) => `${p.amount || ""} ${p.currency || ""} · бронь ${p.code || ""} · платёж ${p.payment || ""}`],
    message: ["Новое сообщение", (p) => (p.name ? `${p.name}: ` : "") + (p.text || "")],
    // гиду
    assigned: ["Вы гид на туре", (p) => `${p.tour || "Тур"} · ${p.date || ""}${p.time ? `, ${p.time}` : ""} · гостей: ${p.guests ?? 1}`],
    guide_message: ["Сообщение от туриста", (p) => (p.name ? `${p.name}: ` : "") + (p.text || "")],
  },
  en: {
    new: ["New booking request", (p) => `${p.tour || "Tour"} · ${p.date || ""}${p.time ? `, ${p.time}` : ""} · guests: ${p.guests ?? 1}`],
    reminder: ["A traveller is waiting", (p) => `The request expires in ${p.left ?? 1} h. ${p.tour || "Tour"} · ${p.date || ""}`],
    stale: ["The agency isn't replying", (p) => `${p.agency || "Agency"}: ${p.tour || "tour"} · ${p.date || ""}. Expires in ${p.left ?? 1} h`],
    lead: ["Request for an agency without a cabinet", (p) => `${p.name || ""} ${p.contact || ""} → ${p.agency || "agency"}: ${p.tour || "tour"} · ${p.date || ""} · guests: ${p.guests ?? 1}`],
    cancelled: ["Booking cancelled", (p) => `${p.tour || "Tour"} · ${p.date || ""}`],
    confirmed: ["Booking confirmed", (p) => `${p.tour || "Tour"} · ${p.date || ""}. Details are in your ticket`],
    declined: ["The agency declined your request", (p) => p.reason || p.tour || ""],
    expired: ["No reply to your request", (p) => `${p.tour || "Tour"}: the agency didn't reply within 24 h`],
    done: ["Tour completed", (p) => `Thanks for travelling with us: ${p.tour || ""}`],
    updated: ["Trip details changed", (p) => `${p.tour || "Tour"} · ${p.date || ""}`],
    paid: ["Booking fee paid", (p) => `${p.tour || "Tour"} · ${p.date || ""}`],
    refund: ["Refund needed", (p) => `${p.amount || ""} ${p.currency || ""} · booking ${p.code || ""} · payment ${p.payment || ""}`],
    message: ["New message", (p) => (p.name ? `${p.name}: ` : "") + (p.text || "")],
    assigned: ["You're the guide on a tour", (p) => `${p.tour || "Tour"} · ${p.date || ""}${p.time ? `, ${p.time}` : ""} · guests: ${p.guests ?? 1}`],
    guide_message: ["Message from a tourist", (p) => (p.name ? `${p.name}: ` : "") + (p.text || "")],
  },
};

const RU_LIKE = new Set(["ru", "ky", "kk", "uz"]);

export function pushLang(lang) {
  return RU_LIKE.has(lang) ? "ru" : "en";
}

// { title, body } или null, если тип неизвестен
export function pushText(kind, payload, lang) {
  const row = TEXT[pushLang(lang)][kind];
  if (!row) return null;
  const body = String(row[1](payload || {})).trim().replace(/\s·\s*$/, "");
  return { title: row[0], body: body.slice(0, 180) };
}

// куда открыть приложение по нажатию
export function pushUrl(event, code) {
  // агентству, админу и гиду — их кабинет (открывается с главной), не билет туриста
  if (event.to_agency || ["lead", "stale", "refund", "assigned", "guide_message"].includes(event.kind)) return "/";
  return code ? `/?ticket=${encodeURIComponent(code)}` : "/";
}
