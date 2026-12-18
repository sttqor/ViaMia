// Дополняет app.json тем, что зависит от файлов, которых может не быть.
// google-services.json (Firebase → настройки проекта → android-приложение kg.viamia.app) нужен для push на android.
// Нет файла — приложение собирается как раньше, только без push на android.
// В облачной сборке файл пишется из секрета GOOGLE_SERVICES_JSON (.github/workflows/mobile-android.yml).
const fs = require("fs");
const path = require("path");

module.exports = ({ config }) => {
  const gs = path.join(__dirname, "google-services.json");
  return {
    ...config,
    android: {
      ...config.android,
      // Google Play принимает только растущий versionCode: в облаке берём номер запуска сборки
      versionCode: Number(process.env.GITHUB_RUN_NUMBER) || config.android?.versionCode || 1,
      ...(fs.existsSync(gs) ? { googleServicesFile: "./google-services.json" } : {}),
    },
  };
};
