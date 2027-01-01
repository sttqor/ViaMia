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
root=$PWD
code=0
flow() { (cd e2e && maestro test "$root/mobile/.maestro/$1.yaml" --debug-output "debug-$1" --flatten-debug-output 2>&1 | tee "flow-$1.txt"; exit "${PIPESTATUS[0]}") || { echo "::error::сценарий $1 не прошёл"; code=1; }; }
new=$(ls apk/*.apk | head -1)
adb logcat -c
# прошлая версия → сохранили данные → новая поверх, как обновление из Google Play
if ls old/*.apk > /dev/null 2>&1; then
  adb install -r "$(ls old/*.apk | head -1)"
  adb shell dumpsys package kg.viamia.app | grep -m2 version
  flow before-update
  adb logcat -c # ошибки прошлой версии не считаем
fi
adb install -r "$new" || { echo "::error::новая версия не ставится поверх прошлой"; code=1; adb uninstall kg.viamia.app; adb install "$new"; }
adb shell dumpsys package kg.viamia.app | grep -m2 version
if ls old/*.apk > /dev/null 2>&1; then
  flow after-update
  bash mobile/.maestro/goat.sh || code=1
  adb shell cmd connectivity airplane-mode enable; sleep 5
  flow offline
  adb shell cmd connectivity airplane-mode disable; sleep 15
fi
# эта сборка подписана отладочным ключом, в assetlinks.json его нет и не будет — разрешаем ссылки сайта сами
adb shell pm get-app-links kg.viamia.app
adb shell pm set-app-links-allowed --user 0 --package kg.viamia.app true
adb shell pm set-app-links-user-selection --user 0 --package kg.viamia.app true osh-explorer2.vercel.app
flow guest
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
