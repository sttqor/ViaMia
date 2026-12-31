// Дополняет app.json тем, что зависит от файлов, которых может не быть.
// google-services.json (Firebase → настройки проекта → android-приложение kg.viamia.app) нужен для push на android.
// Нет файла — приложение собирается как раньше, только без push на android.
// В облачной сборке файл пишется из секрета GOOGLE_SERVICES_JSON (.github/workflows/mobile-android.yml).
const fs = require("fs");
const path = require("path");
const { withGradleProperties } = require("expo/config-plugins");

// Google Play просит удалять неиспользуемые ресурсы (сжатие кода R8 в шаблоне Expo уже включено)
const SHRINK = "android.enableShrinkResourcesInReleaseBuilds";
const withShrinkResources = (config) =>
  withGradleProperties(config, (c) => ({
    ...c,
    modResults: [...c.modResults.filter((x) => x.key !== SHRINK), { type: "property", key: SHRINK, value: "true" }],
  }));

module.exports = ({ config }) => {
  const gs = path.join(__dirname, "google-services.json");
  return withShrinkResources({
    ...config,
    android: {
      ...config.android,
      // Google Play принимает только растущий versionCode: в облаке берём номер запуска сборки
      versionCode: Number(process.env.GITHUB_RUN_NUMBER) || config.android?.versionCode || 1,
      ...(fs.existsSync(gs) ? { googleServicesFile: "./google-services.json" } : {}),
    },
  });
};
