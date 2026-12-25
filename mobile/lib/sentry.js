// Отчёты о падениях в Sentry (проект viamia-mobile) — только из собранного приложения и без личных данных.
// shortcut: плагин @sentry/react-native/expo не подключён (ему нужен SENTRY_AUTH_TOKEN в сборке), поэтому строки js
// в отчёте — по сжатому коду; подключить, если по именам функций место падения не находится.
import * as Sentry from "@sentry/react-native";

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
if (dsn && process.env.NODE_ENV === "production") Sentry.init({ dsn, sendDefaultPii: false });

// Sentry придерживает падение, пока отправляет отчёт, и в журнале телефона остаётся только вторая ошибка — пишем первую сразу
const utils = globalThis.ErrorUtils;
const next = utils?.getGlobalHandler?.();
if (next && process.env.NODE_ENV === "production")
  utils.setGlobalHandler((error, isFatal) => {
    console.error("первая ошибка:", error?.message, error?.stack);
    next(error, isFatal);
  });
