// Демо экрана «Советы» (стол, мечеть, базар) из настоящего кода приложения.
// Сборка в один html: node playbooks/demos/tips-places/build.mjs
import { createRoot } from "react-dom/client";
import { SettingsContext } from "../../../src/settings-context";
import { localize, translate } from "../../../src/i18n";
import { TipPlaces } from "../../../src/TipsParts.jsx";
import "../../../src/index.css";
import "../../../src/Tips.css";

const settings = { t: (k, v) => translate("ru", k, v), loc: (x) => localize(x, "ru") };

createRoot(document.getElementById("root")).render(
  <SettingsContext.Provider value={settings}>
    <div className="screen-body demo">
      <TipPlaces onRead={() => {}} />
    </div>
  </SettingsContext.Provider>,
);
