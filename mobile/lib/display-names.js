// В Hermes нет Intl.DisplayNames — названия языков и валют берём из готовой таблицы (scripts/make-display-names.mjs),
// иначе в переводчике и настройках видны голые коды «ru», «USD»
import NAMES from "./display-names.json";

if (globalThis.Intl && !Intl.DisplayNames) {
  Intl.DisplayNames = class {
    constructor([locale], { type }) {
      this.names = NAMES[type]?.[locale.split("-")[0]] ?? NAMES[type]?.en;
    }
    of(code) {
      return this.names?.[code];
    }
  };
}
