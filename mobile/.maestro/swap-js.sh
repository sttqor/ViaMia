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
# ВРЕМЕННО: отладка AppState
python3 - <<'PY'
import re
p="assets/index.android.bundle"; s=open(p).read()
def r(a,b,n=1):
    global s
    print(s.count(a), a[:60]); s=s.replace(a,b,n)
r("    module.isInitialized = true;\n    var {","    module.isInitialized = true; if (moduleId === globalThis.__AS) console.error('AS load start', new Error().stack);\n    var {")
i=s.index("class AppStateImpl {"); j=s.index("\n},",i); k=s.index(",",j+3); mid=s[j+3:k]
s=s.replace("(function (global) {","globalThis.__AS="+mid+";\n(function (global) {",1) if False else "globalThis.__AS="+mid+";\n"+s
r("  var AppState = new AppStateImpl();\n  var _default = AppState;","  var AppState; try { AppState = new AppStateImpl(); } catch (e) { console.error('AS ctor threw', e && e.message, e && e.stack); throw e; }\n  var _default = AppState; console.error('AS load done', typeof AppState);")
r("  if (supabase) _reactNative.AppState.addEventListener","  { const d = Object.getOwnPropertyDescriptor(_reactNative, 'AppState'); console.error('AS at supabase', String(d && d.get), String(d && d.value), Object.keys(_reactNative).length, 'AppState' in _reactNative); }\n  if (supabase) _reactNative.AppState.addEventListener")
open(p,"w").write(s)
PY
zip -q -0 "$apk" assets/index.android.bundle
"$tools/zipalign" -f -p 4 "$apk" new.apk
keytool -genkeypair -keystore k.p12 -storepass android -alias a -dname CN=test -keyalg RSA -validity 30
"$tools/apksigner" sign --ks k.p12 --ks-pass pass:android new.apk
mv new.apk "$apk"
