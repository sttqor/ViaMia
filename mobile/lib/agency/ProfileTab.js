import { Alert, Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { FileText, Globe, HelpCircle, LogOut, Pencil, ShieldCheck, Trash2, User } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useAuth } from "../../../src/auth-context";
import { LANGUAGES } from "../../../src/i18n";
import { prettyPhone } from "../../../src/phone";
import { SUPPORT_EMAIL } from "../../../src/privacy-text";
import { deleteMyAccount } from "../../../src/api";
import { useAccount } from "../profile/account";
import { LoginMethods } from "../profile/Methods";
import { Divider, NotifsRow, Row, ThemeRow } from "../profile/rows";
import { writeSupport } from "../support";
import { FONT, useColors } from "../theme";
import { useLogout } from "./Gate";
import { Card, Txt } from "./ui";

// «Профиль» в кабинете агентства и гида — как src/agency/ProfileTab.jsx: те же куски, что у туриста, без броней и валют
export function ProfileTab({ name, guide = false }) {
  const { t, lang } = useSettings();
  const { user } = useAuth();
  const account = useAccount();
  const logout = useLogout();
  const c = useColors();
  const tight = { gap: 4 };

  const removeGuide = () =>
    Alert.alert(t("profile.delete"), t("profile.deleteWarn"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("profile.delete"),
        style: "destructive",
        onPress: () => deleteMyAccount().then(logout, (e) => Alert.alert(t(/paid_booking/.test(e?.message) ? "profile.deleteErr.paid" : "ag.saveError"))),
      },
    ]);

  return (
    <>
      <Card>
        <Pressable onPress={() => router.push("/profile-edit")} accessibilityRole="button" accessibilityLabel={t("profile.edit")} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: c.accentGlow }}>
            {account?.avatar ? <Image source={account.avatar} style={{ width: 44, height: 44 }} contentFit="cover" /> : <User color={c.accent} size={22} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{account?.name || t("login.account")}</Text>
            <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{[user?.email || prettyPhone(user?.phone), name].filter(Boolean).join(" · ")}</Text>
          </View>
          <Pencil color={c.muted2} size={16} />
        </Pressable>
      </Card>

      <LoginMethods />

      <Card style={tight}>
        <Row Icon={Globe} title={t("profile.language")} value={LANGUAGES.find((l) => l.code === lang)?.native || lang} onPress={() => router.push("/pick?kind=lang")} />
        <Divider />
        <NotifsRow />
        <Divider />
        <ThemeRow />
      </Card>

      <Card style={tight}>
        <Row Icon={HelpCircle} title={t("profile.help")} sub={SUPPORT_EMAIL} onPress={() => writeSupport()} />
        <Divider />
        <Row Icon={ShieldCheck} title={t("profile.privacy")} onPress={() => router.push("/privacy?kind=privacy")} />
        <Divider />
        <Row Icon={FileText} title={t("profile.terms")} onPress={() => router.push("/privacy?kind=terms")} />
        <Divider />
        <Row Icon={FileText} title={t("ag.terms")} onPress={() => router.push("/privacy?kind=agency-terms")} />
      </Card>

      <Card style={tight}>
        <Row Icon={LogOut} title={t("login.out")} onPress={logout} />
        <Divider />
        {/* гид удаляет аккаунт сам; агентство — через поддержку, чтобы не пропали заявки туристов */}
        {guide ? (
          <Row Icon={Trash2} title={t("profile.delete")} onPress={removeGuide} />
        ) : (
          <>
            <Row Icon={Trash2} title={t("ag.deleteAccount")} onPress={() => writeSupport(t("ag.deleteMailSubject", { name }))} />
            <Txt kind="small" style={{ fontSize: 11, lineHeight: 15 }}>{t("ag.deleteAccountNote")}</Txt>
          </>
        )}
      </Card>
    </>
  );
}
