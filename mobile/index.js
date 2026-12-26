// синхронный localStorage (на SQLite) — до загрузки общего кода из ../src, он читает его при старте
import "expo-sqlite/localStorage/install";
// отчёты о падениях — как можно раньше, чтобы поймать и ошибки запуска
import "./lib/sentry";
import "./lib/display-names";
import { getRandomValues } from "expo-crypto";
import { I18nManager } from "react-native";
import { getLocales } from "expo-localization";

// в Hermes нет crypto.getRandomValues — им делается код брони (makeCode в src/data.js)
globalThis.crypto ??= {};
globalThis.crypto.getRandomValues ??= getRandomValues;
// язык телефона для первого запуска (detectLang в src/SettingsProvider.jsx читает navigator.language)
try {
  if (!globalThis.navigator?.language) globalThis.navigator = { ...globalThis.navigator, language: getLocales()[0]?.languageTag || "" };
} catch {
  /* язык по умолчанию — русский */
}
// арабский или иврит в телефоне не переворачивают экраны: таких языков в приложении нет
I18nManager.allowRTL(false);
// фоновая задача GPS навигатора объявляется до первого рендера
import "./lib/map/background";
import "expo-router/entry";
