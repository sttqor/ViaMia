#!/usr/bin/env bash
# Козёл между городами: снимки по ходу, «назад» и сворачивание посреди перехода. Приложение открыто в Оше.
# Не maestro: он ждёт, пока экран замрёт, и козла не застаёт. Зовёт run.sh, снимки — в e2e/
set -uo pipefail
PKG=kg.viamia.app
bad=0
ui() { adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1; adb shell cat /sdcard/ui.xml | tr '>' '\n'; }
# нажать на элемент с такой подписью целиком
tap() {
  for _ in 1 2 3 4 5 6; do
    b=$(ui | grep -E "(text|content-desc)=\"$1\"" | tail -1 | grep -o 'bounds="[^"]*"' | grep -o '[0-9]*' | tr '\n' ' ')
    if [ -n "$b" ]; then set -- $b; adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 )); return 0; fi
    sleep 2
  done
  echo "::error::козёл: нет на экране «$1»"; bad=1; return 1
}
sees() { for _ in $(seq 15); do ui | grep -qE "(text|content-desc)=\"$1" && return 0; sleep 2; done; echo "::error::козёл: не появилось «$1» ($2)"; bad=1; }
shot() { adb exec-out screencap -p > "e2e/$1.png"; }
open() { adb shell am start -W -a android.intent.action.VIEW -d "viamia://$1" $PKG > /dev/null 2>&1; sleep 8; }
go() { tap "$1. Сменить" && sleep 2 && tap "$2"; }

open map
go Ош Бишкек; for i in 1 2 3 4 5 6 7 8 9; do shot "d1-goat-map-$i"; sleep 0.4; done
sees "Бишкек. Сменить" "после перехода на карте"; sleep 5; shot d1-goat-map-end

open tours
go Бишкек Ош; sleep 1; shot d2-back-before; adb shell input keyevent 4; sleep 1; shot d2-back-after
sees "Сулайман-Тоо самостоятельно" "после «назад»"
adb shell dumpsys window | grep mCurrentFocus | grep -q $PKG || { echo "::error::«назад» во время козла закрыло приложение"; bad=1; }

go Ош Бишкек; sleep 1; adb shell input keyevent 3; sleep 6
adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1; sleep 10; shot d3-home-return
sees "Площадь Ала-Тоо и Манас" "после сворачивания"
go Бишкек Ош; sleep 12
sees "Сулайман-Тоо самостоятельно" "вернулись в Ош"
exit $bad
