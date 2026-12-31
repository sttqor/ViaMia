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

# окна «… isn't responding» самого эмулятора закрывали все экраны; зависание нашего приложения ловим по логу (ниже)
adb shell settings put global hide_error_dialogs 1
adb logcat -c
adb install -r "$APK"
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
sleep 25
shot 01-start
alive || { echo "::error::приложение закрылось сразу после запуска"; fail=1; }

# tap_has: нажать на элемент, у которого текст или подпись содержит строку
tap_has() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  local b
  b=$(adb shell cat /sdcard/ui.xml | tr '>' '\n' | grep -E "(text|content-desc)=\"[^\"]*$1" | head -1 | grep -o 'bounds="[^"]*"' | grep -o '[0-9]*' | tr '\n' ' ')
  [ -z "$b" ] && { echo "нет на экране: $1"; return 1; }
  set -- $b
  adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 ))
}
# первый запуск: открыто два города — сначала город; потом «Кто вы?» — турист
tap_has '(Ош|Osh)"' && sleep 3 || true
tap_has "(Вы турист|tourist)" && sleep 6 || { echo "::error::нет первого экрана «Кто вы?» — дальше снимки ничего не покажут"; fail=1; }
shot 01b-after-onboarding

# экраны по ссылкам (scheme viamia из app.json); после каждого — снимок и проверка, что живо
i=2
for path in tours "tour/self-center" "tour/food-tour" "org?tour=food-tour" map route profile tips saved; do
  adb shell am start -W -a android.intent.action.VIEW -d "viamia://$path" "$PKG" > /dev/null 2>&1
  sleep 8
  shot "$(printf '%02d' $i)-${path//[\/?=]/-}"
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

# ── вход тестовым аккаунтом → поездки → билет → чат → «Маршрут · с гидом» → «Чат с агентством» ──
# Аккаунт: TEST_PHONE (+996 555 000 002, из store-listing.md) и пароль в секрете TEST_PASSWORD.
# У него подтверждённая бронь OSH-QA00-TEST на скрытый тур служебного агентства «ТЕСТ ViaMia QA» —
# сообщения из теста уходят туда, живое агентство их не видит. Monkey — до входа: иначе мог бы отменить бронь.
step() { # шаг сценария: имя, потом проверка, что приложение живо
  shot "$1"
  alive || { echo "::error::приложение упало: $1"; fail=1; adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null; sleep 15; }
}
if [ -n "${TEST_PASSWORD:-}" ]; then
  adb shell am start -W -a android.intent.action.VIEW -d "viamia://login" "$PKG" > /dev/null 2>&1
  sleep 6
  tap_has "[+]996" && adb shell input text "${TEST_PHONE// /}"
  sleep 1
  tap_has "Войти по паролю"; sleep 3
  tap_has "Пароль" && adb shell input text "$TEST_PASSWORD"
  adb shell input keyevent 111 # спрятать клавиатуру (ESC)
  sleep 1
  tap_has "Войти\""
  sleep 10
  step 20-after-login

  adb shell am start -W -a android.intent.action.VIEW -d "viamia://profile" "$PKG" > /dev/null 2>&1
  sleep 8
  step 21-profile-logged-in
  # бронь подтягивается из базы по аккаунту
  tap_has "QA: тестовый тур" || { echo "::error::тестовая бронь не появилась в «Мои поездки»"; fail=1; }
  sleep 8
  step 22-ticket
  tap_has "Чат с агентством" || { echo "::error::в билете нет кнопки чата"; fail=1; }
  sleep 8
  step 23-chat
  # обрыв связи и возврат: чат должен открыться заново со всей историей
  adb shell cmd connectivity airplane-mode enable; sleep 10
  step 24-chat-offline
  adb shell cmd connectivity airplane-mode disable; sleep 15
  step 25-chat-back-online
  if tap_has "Сообщение…"; then
    adb shell input text "autotest%sping"
    sleep 1
    tap_has "Отправить" || true
    sleep 5
    step 26-chat-sent
    adb shell input keyevent 3; sleep 20 # домой и обратно
    adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null; sleep 8
    step 27-chat-after-background
    adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
    adb shell cat /sdcard/ui.xml | grep -q "autotest ping" || { echo "::error::после возврата в чате нет сообщения"; fail=1; }
  else
    echo "::error::в чате нет поля ввода"; fail=1
  fi

  # путь, на котором падало у тестеров: «Маршрут» → «С гидом» → «Чат с агентством»
  adb shell am start -W -a android.intent.action.VIEW -d "viamia://route" "$PKG" > /dev/null 2>&1
  sleep 8
  tap_has "Без гида"; sleep 6
  step 28-route-guided
  tap_has "Чат с агентством" || { echo "::error::нет кнопки «Чат с агентством»"; fail=1; }
  sleep 10
  step 29-chat-from-route

  # экран брони (без отправки: скрытый тур бронировать нельзя — так и задумано)
  adb shell am start -W -a android.intent.action.VIEW -d "viamia://tour/qa-test-tour" "$PKG" > /dev/null 2>&1
  sleep 8
  step 30-tour
else
  echo "::warning::нет секрета TEST_PASSWORD — вход, бронь и чат не проверены"
fi

adb logcat -d > "$OUT/logcat-full.txt"
# только то, что нужно для разбора: падения java и ошибки js
grep -E "FATAL EXCEPTION|AndroidRuntime|ReactNativeJS|JavascriptException|Unhandled JS|ExceptionsManager|com.facebook.react.common" "$OUT/logcat-full.txt" > "$OUT/errors.txt" || true
if grep -q "ANR in $PKG" "$OUT/logcat-full.txt"; then
  echo "::error::приложение зависало (ANR)"
  fail=1
fi
if grep -qE "FATAL EXCEPTION|JavascriptException|Unhandled JS" "$OUT/errors.txt"; then
  echo "::error::в логе есть падение — smoke/errors.txt"
  fail=1
fi
echo "--- ошибки из лога (первые 80 строк) ---"
head -80 "$OUT/errors.txt"
exit $fail
