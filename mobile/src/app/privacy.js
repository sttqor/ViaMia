import { Linking, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Mail } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { fallbackOf } from "../../../src/i18n";
import { PRIVACY, PRIVACY_UPDATED, SUPPORT_EMAIL } from "../../../src/privacy-text";
import { TERMS, TERMS_UPDATED } from "../../../src/terms-text";
import { Screen } from "../../lib/Screen";
import { Button } from "../../lib/ui";
import { FONT, useColors } from "../../lib/theme";

const DOCS = { privacy: [PRIVACY, PRIVACY_UPDATED], terms: [TERMS, TERMS_UPDATED] };

// политика и условия — экран в приложении (src/Privacy.jsx). /privacy?kind=terms — условия
export default function PrivacyScreen() {
  const { t, lang, fmtDate } = useSettings();
  const { kind } = useLocalSearchParams();
  const c = useColors();
  const [texts, updated] = DOCS[kind] || DOCS.privacy;
  const doc = texts[lang] || texts[fallbackOf(lang)] || texts.en;
  return (
    <Screen title={doc.title} subtitle={t("privacy.updated", { date: fmtDate(updated) })}>
      <Text style={{ fontFamily: FONT.ui, fontSize: 15, lineHeight: 23, color: c.ink }}>{doc.intro}</Text>
      {doc.sections.map((s) => (
        <View key={s.h} style={{ gap: 6 }}>
          <Text style={{ fontFamily: FONT.heavy, fontSize: 17, color: c.ink }}>{s.h}</Text>
          {s.p.map((x) => (
            <Text key={x} style={{ fontFamily: FONT.ui, fontSize: 14, lineHeight: 21, color: c.inkSoft }}>{x}</Text>
          ))}
        </View>
      ))}
      <Button secondary icon={<Mail color={c.ink} size={16} />} title={SUPPORT_EMAIL} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} />
    </Screen>
  );
}
