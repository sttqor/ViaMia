import { Text, View } from "react-native";
import { router } from "expo-router";
import { AtSign, ChevronRight, Lock, Phone, ShieldCheck } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useAuth } from "../../../src/auth-context";
import { prettyPhone } from "../../../src/phone";
import { PressScale } from "../ui";
import { FONT, RADIUS, useColors } from "../theme";

// блок профиля «Способы входа»: почта, телефон, пароль (LoginMethods в src/AccountMethods.jsx)
export function LoginMethods() {
  const { t } = useSettings();
  const { user, hasPassword } = useAuth();
  const c = useColors();
  if (!user) return null;
  const rows = [
    { key: "email", Icon: AtSign, label: t("methods.email"), value: user.email, action: t("methods.link") },
    { key: "phone", Icon: Phone, label: t("methods.phone"), value: prettyPhone(user.phone), action: t("methods.link") },
    {
      key: "password",
      Icon: Lock,
      label: t("methods.password"),
      value: hasPassword ? t("methods.passwordOn") : null,
      empty: t("methods.passwordOff"),
      action: hasPassword ? t("methods.change") : t("methods.set"),
      always: true,
    },
  ];
  return (
    <View style={{ padding: 16, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 28 }}>
        <ShieldCheck color={c.accent} size={16} />
        <Text style={{ fontFamily: FONT.heavy, fontSize: 15, color: c.ink }}>{t("methods.title")}</Text>
      </View>
      {rows.map(({ key, Icon, label, value, empty, action, always }) => {
        const canOpen = !value || always;
        return (
          <PressScale
            key={key}
            disabled={!canOpen}
            accessibilityRole={canOpen ? "button" : undefined}
            onPress={() => router.push(`/account?mode=${key}`)}
            style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, borderTopWidth: 1, borderTopColor: c.line }}
          >
            <Icon color={c.muted} size={16} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONT.heavy, fontSize: 14, color: c.ink }}>{label}</Text>
              <Text numberOfLines={1} style={{ fontFamily: FONT.ui, fontSize: 12, color: value ? c.ink : c.muted }}>{value || empty || t("methods.none")}</Text>
            </View>
            {canOpen && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Text style={{ fontFamily: FONT.bold, fontSize: 13, color: c.accent }}>{action}</Text>
                <ChevronRight color={c.accent} size={16} />
              </View>
            )}
          </PressScale>
        );
      })}
    </View>
  );
}
