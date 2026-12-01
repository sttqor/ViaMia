import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackButton } from "./ui";
import { FONT, useColors } from "./theme";
import { TundukBg } from "./Status";

// экран поверх вкладок: «назад» + заголовок, прокрутка, клавиатура не закрывает поля
export function Screen({ title, subtitle, scrollEnabled = true, children }) {
  const c = useColors();
  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <TundukBg />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" scrollEnabled={scrollEnabled}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <BackButton />
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={{ fontFamily: FONT.heavy, fontSize: 18, color: c.ink }}>{title}</Text>
              {subtitle ? <Text style={{ fontFamily: FONT.ui, fontSize: 11, color: c.muted }}>{subtitle}</Text> : null}
            </View>
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
