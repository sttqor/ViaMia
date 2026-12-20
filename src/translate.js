// Переводчик: с любого языка на кыргызский или русский. Общая логика сайта и телефона.
// Сервис — MyMemory (без ключа): до 5000 знаков в сутки с одного ip-адреса, до 500 байт за запрос.
// shortcut: лимит общий на ip (у мобильных операторов один адрес на многих); станет мало — платный сервис через edge function.
const API = "https://api.mymemory.translated.net/get";
const MAX_BYTES = 480;
export const MAX_TEXT = 500;
export const TARGETS = ["ky", "ru"];

// код для распознавания речи; первая часть — код языка для перевода
export const SPEECH_LANGS = [
  "en-US", "ru-RU", "ky-KG", "kk-KZ", "uz-UZ", "tg-TJ", "tr-TR", "az-AZ", "ar-SA", "fa-IR", "ur-PK", "hi-IN", "bn-BD", "zh-CN", "ja-JP", "ko-KR",
  "mn-MN", "vi-VN", "th-TH", "id-ID", "ms-MY", "de-DE", "fr-FR", "es-ES", "it-IT", "pt-PT", "nl-NL", "pl-PL", "uk-UA", "cs-CZ", "sk-SK", "ro-RO",
  "hu-HU", "bg-BG", "sr-RS", "hr-HR", "el-GR", "he-IL", "sv-SE", "da-DK", "fi-FI", "nb-NO", "lt-LT", "lv-LV", "et-EE", "ka-GE", "hy-AM",
];
export const SOURCES = SPEECH_LANGS.map((l) => l.split("-")[0]);
export const speechLang = (code) => SPEECH_LANGS.find((l) => l.startsWith(`${code}-`)) ?? "en-US";

const bytes = (s) => new TextEncoder().encode(s).length;

// длинный текст — по предложениям, потом по словам; китайский без пробелов — по знакам
export function chunks(text, max = MAX_BYTES) {
  const out = [];
  let cur = "";
  const put = (parts, splitNext) => {
    for (const part of parts) {
      if (bytes(cur + part) <= max) cur += part;
      else if (bytes(part) > max && splitNext) splitNext(part);
      else {
        if (cur) out.push(cur);
        cur = part;
      }
    }
  };
  put(text.match(/[^.!?。！？\n]+[.!?。！？\n]*\s*|[.!?。！？\n]+\s*/g) ?? [], (s) => put(s.match(/\S+\s*|\s+/g), (w) => put([...w])));
  if (cur) out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

const ENTITIES = { "&quot;": '"', "&#39;": "'", "&amp;": "&", "&lt;": "<", "&gt;": ">" };
const fail = (code) => Object.assign(new Error(code), { code });

// Ответ сервиса → текст. Берём машинный перевод: «память переводов» от людей бывает мусором («Канча турат?» → «а почём щас бакс?»).
export function readAnswer(json, source) {
  const status = Number(json?.responseStatus);
  if (status === 403 && /DISTINCT LANGUAGES/i.test(json.responseData?.translatedText ?? "")) return source; // уже на нужном языке
  if (status === 429 || json?.quotaFinished) throw fail("limit");
  const matches = Array.isArray(json?.matches) ? json.matches : [];
  const text = matches.find((m) => m["created-by"] === "MT!")?.translation ?? json?.responseData?.translatedText;
  if (status !== 200 || !text) throw fail("net");
  return text.replace(/&(quot|#39|amp|lt|gt);/g, (e) => ENTITIES[e]);
}

// from — код языка или "auto"
export async function translate(text, from, to, signal) {
  if (from === to) return text;
  const pair = `${from === "auto" ? "Autodetect" : from === "zh" ? "zh-CN" : from}|${to}`;
  const out = [];
  for (const part of chunks(text)) {
    const res = await fetch(`${API}?${new URLSearchParams({ q: part, langpair: pair })}`, { signal });
    if (res.status === 429) throw fail("limit");
    if (!res.ok) throw fail("net");
    out.push(readAnswer(await res.json(), part));
  }
  return out.join(" ");
}

// Как прочитать вслух, если не знаешь кириллицу
const LATIN = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", ң: "ng", о: "o", ө: "ö", п: "p", р: "r",
  с: "s", т: "t", у: "u", ү: "ü", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};
export const toLatin = (text, lang) =>
  text.replace(/[а-яёңөү]/gi, (ch) => {
    const low = ch.toLowerCase();
    const latin = lang === "ky" && low === "ж" ? "j" : LATIN[low];
    return ch === low ? latin : latin.charAt(0).toUpperCase() + latin.slice(1);
  });
