#!/usr/bin/env bash
# Вставляет текущий js в готовый apk/*.apk и подписывает отладочным ключом — проверить правку без сборки gradle.
# js не сжат, поэтому в журнале падения видны имена функций. Новые нативные пакеты и ресурсы сюда не попадают.
set -euo pipefail
root=$PWD
apk=$root/$(ls apk/*.apk | head -1)
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
out=$(mktemp -d)
mkdir -p "$out/assets" "$out/res"
cd mobile
npm ci --no-audit --no-fund
npx expo export:embed --platform android --dev false --minify false --entry-file index.js \
  --bundle-output "$out/assets/index.android.bundle" --assets-dest "$out/res"
cd "$out"
zip -q -0 "$apk" assets/index.android.bundle
"$tools/zipalign" -f -p 4 "$apk" new.apk
keytool -genkeypair -keystore k.p12 -storepass android -alias a -dname CN=test -keyalg RSA -validity 30
"$tools/apksigner" sign --ks k.p12 --ks-pass pass:android new.apk
mv new.apk "$apk"
