import { useState } from "react";
import { useSettings } from "../../../src/settings-context";
import { Screen } from "../../lib/Screen";
import { TipPlaces } from "../../lib/tips/TipPlaces";

// «Советы» — как src/Tips.jsx: стол, мечеть, базар — нажми на предмет и прочитай обычай. Больше ничего.
export default function TipsScreen() {
  const { t } = useSettings();
  const [locked, setLocked] = useState(false); // предмет крутят пальцем — страница не едет
  return (
    <Screen title={t("tips.title")} subtitle={t("tips.subtitle")} sand pattern scrollEnabled={!locked}>
      <TipPlaces onLock={setLocked} />
    </Screen>
  );
}
