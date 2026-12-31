import { useCallback, useEffect, useMemo, useState } from "react";
import { SettingsContext, THEMES, cleanSettings } from "./settings-context";
import {
  BASE_LANG,
  CURRENCIES,
  DICT,
  hasLang,
  loadLang,
  formatDate,
  formatDistance,
  formatDuration,
  formatWhen,
  formatMoney,
  formatRate,
  isRtl,
  currencySymbol,
  localeOf,
  localize,
  pluralize,
  translate,
  rateOf,
} from "./i18n";
import { useLiveRates } from "./rates";
import { bookingFeeUsd } from "./booking-fee";

const KEY = "osh-guide-settings";

// "system" → смотрим на настройку телефона
const systemDark = () => {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
};
const resolveTheme = (theme) => (theme === "system" ? (systemDark() ? "dark" : "light") : theme);

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function detectLang() {
  try {
    const code = (navigator.language || "").slice(0, 2).toLowerCase();
    return hasLang(code) ? code : BASE_LANG;
  } catch {
    return BASE_LANG;
  }
}

export function SettingsProvider({ children }) {
  const [initial] = useState(loadSettings);
  const [lang, setLangRaw] = useState(() => (hasLang(initial.lang) ? initial.lang : detectLang()));
  // словарь языка грузится отдельно (кроме ru/en): до загрузки ничего не рисуем, чтобы не мелькал другой язык;
  // не загрузился (нет сети при первом запуске) — рисуем с запасным языком
  const [, setLoaded] = useState(0);
  const [loadFailed, setLoadFailed] = useState(null);
  useEffect(() => {
    if (DICT[lang]) return;
    loadLang(lang)
      .then(() => setLoaded((n) => n + 1))
      .catch(() => setLoadFailed(lang));
  }, [lang]);
  const ready = Boolean(DICT[lang]) || loadFailed === lang;
  // сменить язык: сначала словарь, потом переключение — экраны не пропадают на время загрузки
  const setLangLoaded = useCallback((v) => loadLang(v).catch(() => {}).then(() => setLangRaw(v)), []);
  const [currency, setCurrencyRaw] = useState(() =>
    CURRENCIES.some((c) => c.code === initial.currency) ? initial.currency : "USD"
  );
  const [notifs, setNotifsRaw] = useState(() => initial.notifs ?? true);
  // тема: "light" | "dark" | "system" (по умолчанию — как в телефоне)
  const [theme, setThemeRaw] = useState(() => (THEMES.includes(initial.theme) ? initial.theme : "system"));
  // "self" — сам, "guided" — с гидом, null — ещё не выбрал (покажем онбординг)
  const [travelMode, setTravelModeRaw] = useState(() =>
    initial.travelMode === "self" || initial.travelMode === "guided" ? initial.travelMode : null
  );
  // город — только на устройстве: в аккаунт не едет (телефон в Оше, компьютер в Бишкеке). null — не выбирал
  const [city, setCity] = useState(() => (typeof initial.city === "string" ? initial.city : null));
  // Какие настройки человек поменял сам на этом устройстве (а не стоят по умолчанию).
  // При входе в аккаунт именно они перекрывают облако; после слияния список очищается.
  const [touched, setTouched] = useState(() => new Set(Array.isArray(initial.touched) ? initial.touched : []));

  const touch = useCallback((key) => setTouched((s) => (s.has(key) ? s : new Set(s).add(key))), []);
  const setLang = useCallback((v) => (setLangLoaded(v), touch("lang")), [touch, setLangLoaded]);
  const setCurrency = useCallback((v) => (setCurrencyRaw(v), touch("currency")), [touch]);
  const setNotifs = useCallback((v) => (setNotifsRaw(v), touch("notifs")), [touch]);
  const setTheme = useCallback((v) => (setThemeRaw(v), touch("theme")), [touch]);
  const setTravelMode = useCallback((v) => (setTravelModeRaw(v), touch("travelMode")), [touch]);

  // значения из аккаунта: ставятся без отметки «менял сам»
  const applySynced = useCallback((obj) => {
    const s = cleanSettings(obj);
    if ("lang" in s) setLangLoaded(s.lang);
    if ("currency" in s) setCurrencyRaw(s.currency);
    if ("notifs" in s) setNotifsRaw(s.notifs);
    if ("theme" in s) setThemeRaw(s.theme);
    if ("travelMode" in s) setTravelModeRaw(s.travelMode);
  }, [setLangLoaded]);
  const clearTouched = useCallback(() => setTouched(new Set()), []);

  // живые курсы валют (null, пока не пришли — тогда примерные)
  const live = useLiveRates();
  const rates = live.rates;

  useEffect(() => {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({ lang, currency, notifs, travelMode, theme, city, touched: [...touched] })
      );
    } catch {
      /* хранилище недоступно */
    }
  }, [lang, currency, notifs, travelMode, theme, city, touched]);

  // Тема: атрибут data-theme на <html> (index.css), при "system" следим за сменой в телефоне
  useEffect(() => {
    if (typeof document === "undefined") return undefined; // мобильная версия (mobile/) — тема через useColorScheme
    const apply = () => {
      document.documentElement.dataset.theme = resolveTheme(theme);
    };
    apply();
    if (theme !== "system") return undefined;
    let mq;
    try {
      mq = window.matchMedia("(prefers-color-scheme: dark)");
    } catch {
      return undefined;
    }
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, [theme]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl(lang) ? "rtl" : "ltr";
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      currency,
      setCurrency,
      notifs,
      setNotifs,
      travelMode,
      setTravelMode,
      theme,
      setTheme,
      cityId: city,
      setCity,
      // для синхронизации с аккаунтом (useAccountSync)
      touched,
      applySynced,
      clearTouched,
      locale: localeOf(lang),
      t: (key, vars) => translate(lang, key, vars),
      plural: (key, n) => pluralize(lang, key, n),
      loc: (item) => localize(item, lang),
      // сом показываем всегда (требование платёжки для КР), выбранная валюта — рядом
      money: (usd) => {
        const som = formatMoney(usd, "KGS", lang, rates);
        return currency === "KGS" ? som : `${som} · ${formatMoney(usd, currency, lang, rates)}`;
      },
      bookingFee: (totalUsd) => bookingFeeUsd(totalUsd, rateOf("KGS", rates)), // бронь картой, в USD: до подтверждения — примерно, точную сумму даёт сервер (usePayment.js)
      kgsToUsd: (kgs) => kgs / rateOf("KGS", rates),
      paidText: (amount, code) => `${Number(amount)} ${currencySymbol(code || "KGS", lang)}`, // списано картой: «175 сом»
      // для крупной цены: сом отдельно, выбранная валюта (или null) — мелкой строкой
      moneyParts: (usd) => [formatMoney(usd, "KGS", lang, rates), currency === "KGS" ? null : formatMoney(usd, currency, lang, rates)],
      // «87,45 сом» за 1 USD; ratesDate — дата курса ("2026-11-17") или null, если курс примерный
      fmtRate: (code) => formatRate(code, rates, lang),
      ratesDate: rates ? live.date : null,
      fmtDate: (key) => formatDate(key, lang),
      fmtWhen: (date, opts) => formatWhen(date, lang, opts),
      fmtDuration: (mins) => formatDuration(mins, lang),
      fmtDistance: (km) => formatDistance(km, lang),
    }),
    [
      lang,
      currency,
      notifs,
      travelMode,
      theme,
      city,
      touched,
      setLang,
      setCurrency,
      setNotifs,
      setTheme,
      setTravelMode,
      applySynced,
      clearTouched,
      rates,
      live.date,
    ]
  );

  return <SettingsContext.Provider value={value}>{ready ? children : null}</SettingsContext.Provider>;
}
