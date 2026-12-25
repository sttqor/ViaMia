import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { BackButton } from "./ui";
import { FONT, useColors } from "./theme";
import { TundukBg } from "./Status";

// белая шапка «назад + заголовок», остаётся на месте при прокрутке — .screen-head на сайте
export function ScreenHead({ title, subtitle, children }) {
  const c = useColors();
  const top = useSafeAreaInsets().top;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingTop: top + 12, paddingBottom: 12, paddingHorizontal: 12, borderBottomWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
      <BackButton />
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={{ ...FONT.heavy, fontSize: 16, color: c.ink }}>{title}</Text>
        {subtitle ? <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{subtitle}</Text> : null}
      </View>
      {children}
    </View>
  );
}

// экран поверх вкладок: шапка, прокрутка, клавиатура не закрывает поля. sand — песочный фон (советы, вход), иначе белый, как .screen; pattern — түндүк на фоне
export function Screen({ title, subtitle, sand, pattern, scrollEnabled = true, children }) {
  const c = useColors();
  return (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: sand ? c.bg : c.card }}>
      {pattern && <TundukBg />}
      <ScreenHead title={title} subtitle={subtitle} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" scrollEnabled={scrollEnabled}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
