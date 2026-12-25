#!/usr/bin/env bash
# Ставит apk, проходит guest.yaml, складывает снимки и журнал в e2e/. Падение приложения = ошибка.
set -uo pipefail
mkdir -p e2e
# русский язык: система перезапускается, поэтому ждём, пока снова ответит
adb root && adb wait-for-device
adb shell "setprop persist.sys.locale ru-RU; setprop sys.boot_completed 0; stop; start"
for _ in $(seq 60); do
  [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] && adb shell pm path android >/dev/null 2>&1 && break
  sleep 2
done
sleep 10
adb shell getprop persist.sys.locale
adb install -r "$(ls apk/*.apk | head -1)"
adb shell dumpsys package kg.viamia.app | grep -m2 version
adb logcat -c
root=$PWD
(cd e2e && maestro test "$root/mobile/.maestro/guest.yaml" --debug-output debug --flatten-debug-output)
code=$?
adb exec-out screencap -p > e2e/zz-last.png
adb logcat -d > e2e/logcat.txt
if grep -E "FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)" e2e/logcat.txt; then
  # причина — сразу в журнал: строки приложения и стек, без остальной системы
  grep -E "ReactNativeJS|AndroidRuntime|expo|Expo|SoLoader|DEBUG  " e2e/logcat.txt | cut -c1-600 | head -150
  echo "::error::приложение упало"; code=1; fi
exit $code
