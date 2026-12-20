// Отчёты о падениях в Sentry (проект viamia-mobile) — только из собранного приложения и без личных данных.
// shortcut: плагин @sentry/react-native/expo не подключён (ему нужен SENTRY_AUTH_TOKEN в сборке), поэтому строки js
// в отчёте — по сжатому коду; подключить, если по именам функций место падения не находится.
import * as Sentry from "@sentry/react-native";

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
if (dsn && process.env.NODE_ENV === "production") Sentry.init({ dsn, sendDefaultPii: false });
