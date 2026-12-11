#!/usr/bin/env bash
# Дымовой тест apk на эмуляторе (workflow mobile-test): ставит приложение, открывает экраны по ссылкам,
# гоняет случайные нажатия (monkey), снимает экраны и логи. Падение или ошибка JS — тест красный.
set -u
APK="$1"
PKG=kg.viamia.app
OUT=smoke
mkdir -p "$OUT"
fail=0

shot() { adb exec-out screencap -p > "$OUT/$1.png" || true; }
alive() { adb shell pidof "$PKG" > /dev/null; }

adb logcat -c
adb install -r "$APK"
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
sleep 25
shot 01-start
alive || { echo "::error::приложение закрылось сразу после запуска"; fail=1; }

# первый запуск: экран «Как путешествуешь?» — жмём «Сам» по тексту (координаты из uiautomator)
tap_text() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  local b
  b=$(adb shell cat /sdcard/ui.xml | tr '>' '\n' | grep "text=\"$1\"" | head -1 | grep -o 'bounds="[^"]*"' | grep -o '[0-9]*' | tr '\n' ' ')
  [ -z "$b" ] && return 1
  set -- $b
  adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 ))
}
tap_text "Сам" && sleep 6 || echo "экрана выбора режима нет"
shot 01b-after-onboarding

# экраны по ссылкам (scheme viamia из app.json); после каждого — снимок и проверка, что живо
i=2
for path in tours map route profile tips saved; do
  adb shell am start -W -a android.intent.action.VIEW -d "viamia://$path" "$PKG" > /dev/null 2>&1
  sleep 8
  shot "$(printf '%02d' $i)-$path"
  if ! alive; then
    echo "::error::приложение упало на экране $path"
    fail=1
    adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
    sleep 15
  fi
  i=$((i + 1))
done

# случайные нажатия только внутри приложения, без системных кнопок
adb shell monkey -p "$PKG" --pct-syskeys 0 --pct-appswitch 0 --throttle 300 -s 42 -v 500 > "$OUT/monkey.txt" 2>&1 || true
sleep 3
shot 99-after-monkey
alive || { echo "::error::приложение упало во время случайных нажатий (monkey.txt)"; fail=1; }

adb logcat -d > "$OUT/logcat-full.txt"
# только то, что нужно для разбора: падения java и ошибки js
grep -E "FATAL EXCEPTION|AndroidRuntime|ReactNativeJS|JavascriptException|Unhandled JS|ExceptionsManager|com.facebook.react.common" "$OUT/logcat-full.txt" > "$OUT/errors.txt" || true
if grep -qE "FATAL EXCEPTION|JavascriptException|Unhandled JS" "$OUT/errors.txt"; then
  echo "::error::в логе есть падение — smoke/errors.txt"
  fail=1
fi
echo "--- ошибки из лога (первые 80 строк) ---"
head -80 "$OUT/errors.txt"
exit $fail
