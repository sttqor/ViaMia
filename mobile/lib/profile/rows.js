import { useEffect, useState } from "react";
import { AppState, Linking, Pressable, Switch, Text, View } from "react-native";
import { Bell, ChevronRight, Moon } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useAuth } from "../../../src/auth-context";
import { PressScale, Segmented } from "../ui";
import { askPushPermission, pushPermission } from "../push";
import { FONT, useColors } from "../theme";

// строки настроек — общие для профиля туриста и «Профиля» в кабинетах агентства и гида

export function Divider() {
  const c = useColors();
  return <View style={{ height: 1, backgroundColor: c.line }} />;
}

// строка-кнопка: значок, подпись (и подпись мельче), справа значение и стрелка
export function Row({ Icon, title, sub, value, onPress, danger, right }) {
  const c = useColors();
  const color = danger ? c.danger : c.accent;
  return (
    <PressScale onPress={onPress} disabled={!onPress} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
      <Icon color={color} size={16} />
      <View style={{ flex: 1 }}>
        <Text style={{ ...(danger ? FONT.heavy : FONT.ui), fontSize: 16, color: danger ? c.danger : c.ink }}>{title}</Text>
        {sub ? <Text style={{ ...FONT.ui, fontSize: 11, lineHeight: 15, color: c.muted }}>{sub}</Text> : null}
      </View>
      {value ? <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{value}</Text> : null}
      {right || (onPress && <ChevronRight color={c.muted} size={16} />)}
    </PressScale>
  );
}

// уведомления: запрет в телефоне — переключатель честно выключен, под ним — в настройки
export function NotifsRow() {
  const { t, lang, notifs, setNotifs } = useSettings();
  const { enabled, user } = useAuth();
  const c = useColors();
  const [perm, setPerm] = useState("undetermined");
  useEffect(() => {
    pushPermission().then(setPerm);
    // вернулись из настроек телефона — разрешение могло поменяться
    const sub = AppState.addEventListener("change", (st) => st === "active" && pushPermission().then(setPerm));
    return () => sub.remove();
  }, []);
  const onNotifs = async (on) => {
    if (on && perm === "denied") return Linking.openSettings();
    setNotifs(on);
    if (on && perm !== "granted") setPerm(await askPushPermission(lang));
  };
  const muted = { ...FONT.ui, fontSize: 11, lineHeight: 15, color: c.muted };
  return (
    <>
      <Row Icon={Bell} title={t("profile.notifs")} right={<Switch value={notifs && perm !== "denied"} onValueChange={onNotifs} trackColor={{ true: c.accent, false: c.line }} thumbColor={c.onDark} />} />
      {perm === "denied" ? (
        <Pressable onPress={() => Linking.openSettings()}>
          <Text style={muted}>{t("profile.notifsBlockedApp")}</Text>
        </Pressable>
      ) : notifs && enabled && !user ? (
        <Text style={muted}>{t("profile.notifsLogin")}</Text>
      ) : null}
    </>
  );
}

export function ThemeRow() {
  const { t, theme, setTheme } = useSettings();
  const c = useColors();
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Moon color={c.accent} size={16} />
        <Text style={{ ...FONT.ui, fontSize: 16, color: c.ink }}>{t("profile.theme")}</Text>
      </View>
      <Segmented label={t("profile.theme")} value={theme} onChange={setTheme} options={["light", "dark", "system"].map((v) => ({ value: v, label: t(`theme.${v}`) }))} />
    </>
  );
}
