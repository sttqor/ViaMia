import { Text, View } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { Mail } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { fallbackOf } from "../../../src/i18n";
import { writeSupport } from "../../lib/support";
import { PRIVACY, PRIVACY_UPDATED, SUPPORT_EMAIL } from "../../../src/privacy-text";
import { TERMS, TERMS_UPDATED } from "../../../src/terms-text";
import { PAYMENT, PAYMENT_UPDATED } from "../../../src/payment-text";
import { AGENCY_TERMS, AGENCY_TERMS_UPDATED } from "../../../src/agency-terms-text";
import { Screen } from "../../lib/Screen";
import { Button } from "../../lib/ui";
import { FONT, useColors } from "../../lib/theme";

const DOCS = {
  privacy: [PRIVACY, PRIVACY_UPDATED],
  terms: [TERMS, TERMS_UPDATED],
  payment: [PAYMENT, PAYMENT_UPDATED],
  "agency-terms": [AGENCY_TERMS, AGENCY_TERMS_UPDATED],
};
// логотипы — те же, что public/pay на сайте
const PAY_LOGOS = [
  ["Visa", require("../../assets/pay/visa.svg")],
  ["Mastercard", require("../../assets/pay/mastercard.svg")],
  ["Элкарт", require("../../assets/pay/elcard.svg")],
];

// политика и условия — экран в приложении (src/Privacy.jsx). /privacy?kind=terms — условия, kind=payment — оплата и возврат, kind=agency-terms — для агентств
export default function PrivacyScreen() {
  const { t, lang, fmtDate } = useSettings();
  const { kind } = useLocalSearchParams();
  const c = useColors();
  const [texts, updated] = DOCS[kind] || DOCS.privacy;
  const doc = texts[lang] || texts[fallbackOf(lang)] || texts.en;
  return (
    <Screen title={doc.title} subtitle={t("privacy.updated", { date: fmtDate(updated) })}>
      <Text style={{ ...FONT.ui, fontSize: 15, lineHeight: 23, color: c.ink }}>{doc.intro}</Text>
      {kind === "payment" && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {PAY_LOGOS.map(([name, file]) => (
            <View key={name} style={{ width: 72, height: 44, paddingVertical: 6, paddingHorizontal: 8, borderWidth: 1, borderColor: c.line, borderRadius: 8, backgroundColor: c.onDark }}>
              <Image source={file} accessibilityLabel={name} style={{ flex: 1 }} contentFit="contain" />
            </View>
          ))}
        </View>
      )}
      {doc.sections.map((s) => (
        <View key={s.h} style={{ gap: 8, marginBottom: 6 }}>
          <Text style={{ ...FONT.heavy, fontSize: 17, color: c.ink }}>{s.h}</Text>
          {s.p.map((x) => (
            <Text key={x} style={{ ...FONT.ui, fontSize: 13, lineHeight: 20, color: c.inkSoft }}>{x}</Text>
          ))}
        </View>
      ))}
      <Button secondary icon={<Mail color={c.ink} size={16} />} title={SUPPORT_EMAIL} onPress={() => writeSupport()} />
    </Screen>
  );
}
