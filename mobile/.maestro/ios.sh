#!/usr/bin/env bash
# Ставит сборку на самый новый iPhone симулятора, проходит ios.yaml, складывает снимки и журнал в e2e/. Падение = ошибка.
set -uo pipefail
mkdir -p e2e
app=$(ls -d mobile/ios/build/Build/Products/Release-iphonesimulator/*.app | head -1)
id=$(xcrun simctl list devices available -j | node -e '
  const { devices } = JSON.parse(require("fs").readFileSync(0));
  const runtimes = Object.keys(devices).filter((r) => r.includes("iOS") && devices[r].some((d) => d.name.startsWith("iPhone")));
  const last = runtimes.sort((a, b) => a.localeCompare(b, "en", { numeric: true })).at(-1);
  const d = devices[last].find((x) => /^iPhone \d+$/.test(x.name)) || devices[last].find((x) => x.name.startsWith("iPhone"));
  console.error(last, d.name);
  console.log(d.udid);')
xcrun simctl boot "$id" && xcrun simctl bootstatus "$id" -b >/dev/null
# русский язык: действует после перезапуска
xcrun simctl spawn "$id" defaults write -g AppleLanguages -array ru-RU
xcrun simctl spawn "$id" defaults write -g AppleLocale ru_RU
xcrun simctl shutdown "$id"; xcrun simctl boot "$id"; xcrun simctl bootstatus "$id" -b >/dev/null
xcrun simctl install "$id" "$app" || exit 1
code=0
start=$(date "+%Y-%m-%d %H:%M:%S")
root=$PWD
(cd e2e && maestro --device "$id" test "$root/mobile/.maestro/ios.yaml" --debug-output debug --flatten-debug-output 2>&1 | tee flow-ios.txt; exit "${PIPESTATUS[0]}") || { echo "::error::сценарий ios не прошёл"; code=1; }
xcrun simctl io "$id" screenshot e2e/zz-last.png
# живой сайт в Safari — карта должна открыться
(cd e2e && maestro --device "$id" test "$root/mobile/.maestro/web.yaml" 2>&1 | tee flow-web.txt; exit "${PIPESTATUS[0]}") || { echo "::error::сайт в Safari не прошёл"; code=1; }
xcrun simctl io "$id" screenshot e2e/zz-web.png
xcrun simctl spawn "$id" log show --start "$start" --style compact --predicate 'process == "ViaMia" AND (messageType == error OR messageType == fault)' | tail -400 | cut -c1-600 > e2e/log-ios.txt
if ls ~/Library/Logs/DiagnosticReports/ViaMia* >/dev/null 2>&1; then
  head -c 6000 "$(ls -t ~/Library/Logs/DiagnosticReports/ViaMia* | head -1)" > e2e/crash.txt
  echo "::error::приложение упало"; code=1
fi
exit $code
