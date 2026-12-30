// Данные и логика главной — общие для сайта (src/HomeBlocks.jsx) и телефона (mobile/):
// погода Оша (Open-Meteo), восход/закат, SOS-номера, фразы на кыргызском.
import { useCallback, useEffect, useRef, useState } from "react";
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSun, Moon, Snowflake, Sun } from "lucide-react";

export const OSH = { lat: 40.5283, lng: 72.7985, tz: "Asia/Bishkek" };

// ── шапка: «Ош» и погода ─────────────────────────────────────────

// Коды погоды WMO → значок и подпись
// 1 — «в основном ясно»: тоже солнце
// key — ключ подписи в словаре: t(`wx.c.${key}`)
export function weatherKind(code, isDay) {
  if (code <= 1) return { Icon: isDay ? Sun : Moon, key: "clear" };
  if (code === 2) return { Icon: isDay ? CloudSun : Moon, key: "partly" };
  if (code === 3) return { Icon: Cloud, key: "cloudy" };
  if (code === 45 || code === 48) return { Icon: CloudFog, key: "fog" };
  if (code >= 51 && code <= 57) return { Icon: CloudDrizzle, key: "drizzle" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { Icon: CloudRain, key: "rain" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { Icon: Snowflake, key: "snow" };
  if (code >= 95) return { Icon: CloudLightning, key: "storm" };
  return { Icon: Cloud, key: "cloudy" };
}

// Open-Meteo обновляет «сейчас» раз в 15 минут — чаще спрашивать нет смысла
export const WX_KEY = "osh-weather-v3";
export const WX_TTL = 10 * 60 * 1000;

const wxKey = (city) => (city.id && city.id !== "osh" ? `${WX_KEY}-${city.id}` : WX_KEY);
// "2026-11-17" — сегодняшняя дата в Оше
export const oshDay = (d = new Date()) => new Intl.DateTimeFormat("sv-SE", { timeZone: OSH.tz }).format(d);

function readWxCache(city) {
  try {
    const c = JSON.parse(localStorage.getItem(wxKey(city)));
    return c?.data?.sun?.length ? c : null;
  } catch {
    return null;
  }
}

async function fetchWeather(city) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lng}` +
    "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day" +
    "&hourly=temperature_2m,weather_code,precipitation_probability,is_day&forecast_hours=13" +
    "&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min&forecast_days=2" +
    `&wind_speed_unit=ms&timezone=${encodeURIComponent(OSH.tz)}`;
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json();
  const h = j.hourly;
  return {
    temp: j.current.temperature_2m,
    feels: j.current.apparent_temperature,
    code: j.current.weather_code,
    wind: j.current.wind_speed_10m,
    isDay: j.current.is_day === 1,
    // сегодня и завтра: после заката показываем завтрашний рассвет
    sun: j.daily.sunrise.map((rise, i) => ({ rise, set: j.daily.sunset[i] })),
    max: j.daily.temperature_2m_max[0],
    min: j.daily.temperature_2m_min[0],
    // первый час — текущий, его уже показывает крупная цифра
    hours: h.time.slice(1).map((time, i) => ({
      time,
      temp: h.temperature_2m[i + 1],
      code: h.weather_code[i + 1],
      rain: h.precipitation_probability?.[i + 1] ?? 0,
      isDay: h.is_day[i + 1] === 1,
    })),
  };
}

// Погода держится свежей сама: раз в 10 минут, при возврате в приложение и при появлении сети.
// Город — на всё время жизни компонента: при смене города ставьте key, иначе мелькнёт чужая погода.
export function useOshWeather(city = OSH) {
  const [state, setState] = useState(() => {
    const c = readWxCache(city);
    return { data: c?.data ?? null, at: c?.at ?? 0, loading: false, failed: false };
  });
  const busy = useRef(false);

  const refresh = useCallback(async (force = false) => {
    const c = readWxCache(city);
    // свежий кэш берём, только если восход/закат в нём на сегодня
    if (!force && c && Date.now() - c.at < WX_TTL && c.data.sun[0].rise.startsWith(oshDay())) return;
    if (busy.current) return;
    busy.current = true;
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await fetchWeather(city);
      const at = Date.now();
      setState({ data, at, loading: false, failed: false });
      try {
        localStorage.setItem(wxKey(city), JSON.stringify({ at, data }));
      } catch {
        /* хранилище недоступно — просто не кэшируем */
      }
    } catch {
      // без сети остаётся последняя погода, но с пометкой
      setState((s) => ({ ...s, loading: false, failed: true }));
    } finally {
      busy.current = false;
    }
  }, [city]);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const id = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") refresh();
    }, 60 * 1000);
    if (typeof document === "undefined") return () => (clearTimeout(first), clearInterval(id)); // мобильная версия (mobile/)
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const onOnline = () => refresh(true);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [refresh]);

  return { ...state, refresh: () => refresh(true) };
}

// "2026-11-15T07:12" (время Оша) → минуты от полуночи
export const minutesOf = (iso) => {
  const [h, m] = iso.slice(11, 16).split(":").map(Number);
  return h * 60 + m;
};

export const deg = (n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n))}°`;

export const SOS = [
  { num: "112", key: "sos.112" },
  { num: "103", key: "sos.103" },
  { num: "102", key: "sos.102" },
  { num: "101", key: "sos.101" },
];

// Фразы на кыргызском: задел под быстрый переводчик.
// say — транскрипция для своего языка, ударный слог заглавными (в кыргызском ударение почти всегда на последнем слоге).
// audio — имя кыргызской записи: src/phrase-audio/<audio>.mp3 (нет файла — читает системный голос).
export const PHRASES = [
  {
    ky: "Салам!", audio: "salam",
    ru: "Привет!", en: "Hello!", kk: "Сәлем!", uz: "Salom!", tr: "Merhaba!", de: "Hallo!", fr: "Bonjour !", es: "¡Hola!", zh: "你好！", ja: "こんにちは！", ko: "안녕하세요!",
    say: { ru: "са-ЛАМ", en: "sa-LAHM", uz: "sa-LAM", tr: "sa-LAM", de: "sa-LAM", fr: "sa-LAM", es: "sa-LAM", zh: "sa-LAM", ja: "サラム", ko: "살람" },
  },
  {
    ky: "Рахмат", audio: "rakhmat",
    ru: "Спасибо", en: "Thank you", kk: "Рақмет", uz: "Rahmat", tr: "Teşekkürler", de: "Danke", fr: "Merci", es: "Gracias", zh: "谢谢", ja: "ありがとう", ko: "감사합니다",
    say: { ru: "рах-МАТ", en: "rakh-MAHT", uz: "rah-MAT", tr: "rah-MAT", de: "rach-MAT", fr: "rakh-MAT", es: "raj-MAT", zh: "rakh-MAT", ja: "ラフマット", ko: "라흐마트" },
  },
  {
    ky: "Кандайсыз?", audio: "kandaisyz",
    ru: "Как дела?", en: "How are you?", kk: "Қалыңыз қалай?", uz: "Qalaysiz?", tr: "Nasılsınız?", de: "Wie geht es Ihnen?", fr: "Comment allez-vous ?", es: "¿Cómo está?", zh: "你好吗？", ja: "お元気ですか？", ko: "어떻게 지내세요?",
    say: { ru: "кан-дай-СЫЗ", en: "kahn-dai-SUHZ", uz: "kan-day-SIZ", tr: "kan-day-SIZ", de: "kan-dai-SYS", fr: "kan-daï-SYZ", es: "kan-dai-SIZ", zh: "kan-dai-SYZ", ja: "カンダイスズ", ko: "칸다이스즈" },
  },
  {
    ky: "Канча турат?", audio: "kancha-turat",
    ru: "Сколько стоит?", en: "How much is it?", kk: "Қанша тұрады?", uz: "Qancha turadi?", tr: "Ne kadar?", de: "Wie viel kostet das?", fr: "Combien ça coûte ?", es: "¿Cuánto cuesta?", zh: "多少钱？", ja: "いくらですか？", ko: "얼마예요?",
    say: { ru: "кан-ЧА ту-РАТ", en: "kahn-CHAH too-RAHT", uz: "kan-CHA tu-RAT", tr: "kan-ÇA tu-RAT", de: "kan-TSCHA tu-RAT", fr: "kan-TCHA tou-RAT", es: "kan-CHA tu-RAT", zh: "kan-CHA tu-RAT", ja: "カンチャ トゥラット", ko: "칸차 투라트" },
  },
  {
    ky: "Кечиресиз", audio: "kechiresiz",
    ru: "Извините", en: "Excuse me", kk: "Кешіріңіз", uz: "Kechirasiz", tr: "Affedersiniz", de: "Entschuldigung", fr: "Excusez-moi", es: "Disculpe", zh: "对不起", ja: "すみません", ko: "실례합니다",
    say: { ru: "ке-чи-ре-СИЗ", en: "keh-chee-reh-SEEZ", uz: "ke-chi-re-SIZ", tr: "ke-çi-re-SİZ", de: "ke-tschi-re-SIS", fr: "ké-tchi-ré-SIZ", es: "ke-chi-re-SIZ", zh: "ke-chi-re-SIZ", ja: "ケチレスィズ", ko: "케치레시즈" },
  },
  {
    ky: "Даамдуу!", audio: "daamduu",
    ru: "Вкусно!", en: "Delicious!", kk: "Дәмді!", uz: "Mazali!", tr: "Lezzetli!", de: "Köstlich!", fr: "Délicieux !", es: "¡Delicioso!", zh: "好吃！", ja: "おいしい！", ko: "맛있어요!",
    say: { ru: "даам-ДУУ", en: "dahm-DOO", uz: "daam-DUU", tr: "daam-DUU", de: "daam-DUU", fr: "daam-DOU", es: "daam-DUU", zh: "daam-DUU", ja: "ダームドゥー", ko: "다암두" },
  },
  {
    ky: "Базар кайда?", audio: "bazar-kaida",
    ru: "Где базар?", en: "Where is the bazaar?", kk: "Базар қайда?", uz: "Bozor qayerda?", tr: "Pazar nerede?", de: "Wo ist der Basar?", fr: "Où est le bazar ?", es: "¿Dónde está el bazar?", zh: "巴扎在哪里？", ja: "バザールはどこですか？", ko: "바자르가 어디예요?",
    say: { ru: "ба-ЗАР кай-ДА", en: "bah-ZAHR kai-DAH", uz: "ba-ZAR kay-DA", tr: "ba-ZAR kay-DA", de: "ba-SAR kai-DA", fr: "ba-ZAR kaï-DA", es: "ba-ZAR kai-DA", zh: "ba-ZAR kai-DA", ja: "バザール カイダ", ko: "바자르 카이다" },
  },
  {
    ky: "Жардам бериңизчи", audio: "jardam",
    ru: "Помогите, пожалуйста", en: "Please help me", kk: "Көмектесіңізші", uz: "Iltimos, yordam bering", tr: "Lütfen yardım edin", de: "Bitte helfen Sie mir", fr: "Aidez-moi, s’il vous plaît", es: "Ayúdeme, por favor", zh: "请帮帮我", ja: "助けてください", ko: "도와주세요",
    say: { ru: "жар-ДАМ бе-ри-нгиз-ЧИ", en: "jar-DAHM beh-ring-iz-CHEE", uz: "jar-DAM be-ring-iz-CHI", tr: "car-DAM be-ri-ngiz-Çİ", de: "dschar-DAM be-ri-ngis-TSCHI", fr: "djar-DAM bé-ri-ngiz-TCHI", es: "yar-DAM be-ri-nguiz-CHI", zh: "jar-DAM be-ri-ngiz-CHI", ja: "ジャルダム ベリンギズチ", ko: "자르담 베링기즈치" },
  },
  {
    ky: "Ооба / Жок", audio: "ooba-jok",
    ru: "Да / Нет", en: "Yes / No", kk: "Иә / Жоқ", uz: "Ha / Yoʻq", tr: "Evet / Hayır", de: "Ja / Nein", fr: "Oui / Non", es: "Sí / No", zh: "是 / 不是", ja: "はい / いいえ", ko: "네 / 아니요",
    say: { ru: "оо-БА / ЖОК", en: "oh-BAH / JOHK", uz: "oo-BA / JOK", tr: "oo-BA / COK", de: "oo-BA / DSCHOK", fr: "oo-BA / DJOK", es: "oo-BA / YOK", zh: "oo-BA / JOK", ja: "オーバ / ジョク", ko: "오오바 / 조크" },
  },
  {
    ky: "Жакшы калыңыз", audio: "jakshy-kalynyz",
    ru: "До свидания", en: "Goodbye", kk: "Сау болыңыз", uz: "Xayr", tr: "Hoşça kalın", de: "Auf Wiedersehen", fr: "Au revoir", es: "Adiós", zh: "再见", ja: "さようなら", ko: "안녕히 계세요",
    say: { ru: "жак-ШЫ ка-лы-НГЫЗ", en: "jahk-SHUH kah-luh-NGUHZ", uz: "jak-SHI ka-li-NGIZ", tr: "cak-ŞI ka-lı-NGIZ", de: "dschak-SCHY ka-ly-NGYS", fr: "djak-CHY ka-ly-NGYZ", es: "yak-SHI ka-li-NGUIZ", zh: "jak-SHY ka-ly-NGYZ", ja: "ジャクシュ カルングズ", ko: "작쉬 칼릉으즈" },
  },
];

export const phraseAudio = (text) => PHRASES.find((p) => p.ky === text)?.audio;

// кыргызского голоса почти нигде нет — для русского голоса ң ө ү меняем на близкие звуки
export const toRussianSounds = (s) =>
  s.replace(/ң/g, "нг").replace(/Ң/g, "Нг").replace(/ө/g, "о").replace(/Ө/g, "О").replace(/ү/g, "у").replace(/Ү/g, "У");
