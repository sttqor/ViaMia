import { useSettings } from "../../../src/settings-context";
import { Screen } from "../../lib/Screen";
import { EventsList } from "../../lib/booking/EventsList";

// тот же список, что в листе колокольчика (на экран могут вести ссылки)
export default function EventsScreen() {
  const { t } = useSettings();
  return (
    <Screen title={t("bell.title")}>
      <EventsList />
    </Screen>
  );
}
