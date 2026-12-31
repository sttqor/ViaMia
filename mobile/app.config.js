// Дополняет app.json тем, что зависит от файлов, которых может не быть.
// google-services.json (Firebase → настройки проекта → android-приложение kg.viamia.app) нужен для push на android.
// Нет файла — приложение собирается как раньше, только без push на android.
// В облачной сборке файл пишется из секрета GOOGLE_SERVICES_JSON (.github/workflows/mobile-android.yml).
const fs = require("fs");
const path = require("path");
const { AndroidConfig, withAndroidManifest, withGradleProperties } = require("expo/config-plugins");

// Google Play просит удалять неиспользуемые ресурсы (сжатие кода R8 в шаблоне Expo уже включено)
const SHRINK = "android.enableShrinkResourcesInReleaseBuilds";
const withShrinkResources = (config) =>
  withGradleProperties(config, (c) => ({
    ...c,
    modResults: [...c.modResults.filter((x) => x.key !== SHRINK), { type: "property", key: SHRINK, value: "true" }],
  }));

// Метку обновлений Expo кладёт в строки ресурсов, а автоперевод Google Play «переводит» и её: у 1.0.5–1.0.7 из магазина
// на всех 48 языках осталось 1.0.1, и обновления по воздуху не доходили. Поэтому пишем её прямо в манифест:
// приставку «string:» expo-updates снимает сам (UpdatesConfiguration.kt).
// Запись в память телефона нужна только камере на Android 7–9 — новее не просим.
const RUNTIME = "expo.modules.updates.EXPO_RUNTIME_VERSION";
const WRITE = "android.permission.WRITE_EXTERNAL_STORAGE";
const withManifest = (config) =>
  withAndroidManifest(config, (c) => {
    const { manifest } = c.modResults;
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults), RUNTIME, `string:${c.version}`);
    AndroidConfig.Manifest.ensureToolsAvailable(c.modResults);
    manifest["uses-permission"] = [
      ...(manifest["uses-permission"] || []).filter((p) => p.$["android:name"] !== WRITE),
      { $: { "android:name": WRITE, "android:maxSdkVersion": "28", "tools:replace": "android:maxSdkVersion" } },
    ];
    return c;
  });

module.exports = ({ config }) => {
  const gs = path.join(__dirname, "google-services.json");
  return withManifest(withShrinkResources({
    ...config,
    android: {
      ...config.android,
      // Google Play принимает только растущий versionCode: в облаке берём номер запуска сборки
      versionCode: Number(process.env.GITHUB_RUN_NUMBER) || config.android?.versionCode || 1,
      ...(fs.existsSync(gs) ? { googleServicesFile: "./google-services.json" } : {}),
    },
  }));
};
