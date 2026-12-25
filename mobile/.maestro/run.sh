#!/usr/bin/env bash
# Ставит apk, проходит guest.yaml, складывает снимки и журнал в e2e/. Падение приложения = ошибка.
set -uo pipefail
mkdir -p e2e
adb install -r "$(ls apk/*.apk | head -1)"
adb shell dumpsys package kg.viamia.app | grep -m2 version
adb logcat -c
root=$PWD
(cd e2e && maestro test "$root/mobile/.maestro/guest.yaml" --debug-output debug --flatten-debug-output)
code=$?
adb exec-out screencap -p > e2e/zz-last.png
adb logcat -d > e2e/logcat.txt
if grep -E "FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)" e2e/logcat.txt; then echo "::error::приложение упало"; code=1; fi
exit $code
