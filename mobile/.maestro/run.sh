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
# медленный эмулятор после перезапуска показывает «Интерфейс системы не отвечает» поверх приложения;
# падение и зависание самого приложения ловим по журналу ниже
adb shell settings put global hide_error_dialogs 1
sleep 30
adb shell getprop persist.sys.locale
adb install -r "$(ls apk/*.apk | head -1)"
adb shell dumpsys package kg.viamia.app | grep -m2 version
adb logcat -c
root=$PWD
(cd e2e && maestro test "$root/mobile/.maestro/guest.yaml" --debug-output debug --flatten-debug-output)
code=$?
adb exec-out screencap -p > e2e/zz-last.png
adb logcat -d > e2e/logcat.txt
if grep -E "FATAL EXCEPTION|ANR in kg.viamia|ReactNativeJS.*(TypeError|ReferenceError|Invariant)" e2e/logcat.txt; then
  # причина — сразу в журнал: строки приложения и стек, без остальной системы
  pid=$(grep -m1 "FATAL EXCEPTION\|ReactNativeJS" e2e/logcat.txt | awk '{print $3}')
  grep ReactNativeJS e2e/logcat.txt | cut -c1-3000 | head -80
  awk -v p="$pid" '$3 == p' e2e/logcat.txt | grep -v "embeddedAssetFileMap\|SoLoader\|dev.expo.updates" | cut -c1-3000 | tail -220
  echo "::error::приложение упало"; code=1; fi
# снимки гостя — мелкими картинками и в журнал: Artifacts открываются не из каждой сети
for f in $(find e2e -name "*.png" | sort); do
  echo "SHOT $(basename "$f") $(convert "$f" -resize 400x -quality 60 jpg:- | base64 -w0)"
done
exit $code
