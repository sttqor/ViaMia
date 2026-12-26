// Версия старше минимальной (app_config.min_version в базе) — вместо приложения просим обновиться.
import { Linking, Platform, Text, View } from "react-native";
import Constants from "expo-constants";
import { useContent } from "../../src/content-context";
import { useSettings } from "../../src/settings-context";
import { isOlder } from "../../src/version";
import { Tunduk } from "./Status";
import { Button } from "./ui";
import { FONT, useColors } from "./theme";

// shortcut: в app store приложения ещё нет — на ios кнопки нет; появится ссылка — добавить
const STORE = Platform.OS === "android" ? "https://play.google.com/store/apps/details?id=kg.viamia.app" : null;

export function UpdateGate({ children }) {
  const { config } = useContent();
  const { t } = useSettings();
  const c = useColors();
  if (!isOlder(Constants.expoConfig?.version, config.minVersion)) return children;
  return (
    <View accessibilityRole="alert" style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24, backgroundColor: c.bg }}>
      <Tunduk size={64} />
      <Text style={{ ...FONT.display, fontSize: 22, color: c.ink, textAlign: "center" }}>{t("upd.title")}</Text>
      <Text style={{ maxWidth: 300, ...FONT.ui, fontSize: 15, lineHeight: 21, color: c.muted, textAlign: "center" }}>{t("upd.text")}</Text>
      {STORE && <Button title={t("upd.btn")} onPress={() => Linking.openURL(STORE).catch(() => {})} />}
    </View>
  );
}
