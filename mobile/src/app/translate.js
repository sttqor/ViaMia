import { useEffect, useState } from "react";
import { AppState, FlatList, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Copy, Mic, Square, Volume2, X } from "lucide-react-native";
import { displayName } from "../../../src/i18n";
import { useSettings } from "../../../src/settings-context";
import { LANGS, MAX_TEXT, speechLang, toLatin } from "../../../src/translate";
import { useTranslator } from "../../../src/useTranslator";
import { TRAVEL_PHRASES, phraseTarget } from "../../../src/travel-phrases";
import { Screen } from "../../lib/Screen";
import { speakText, stopSpeech } from "../../lib/speech";
import { FONT, RADIUS, cardBox, useColors } from "../../lib/theme";
import { Button, IconButton, PressScale } from "../../lib/ui";
import { useDictation } from "../../lib/useDictation";

const READS_CYRILLIC = ["ru", "ky", "kk"];

// «Переводчик» — как src/Translator.jsx: у каждой стороны свой язык и микрофон, перевод на язык второй стороны
export default function TranslateScreen() {
  const { t, lang } = useSettings();
  const c = useColors();
  const [copied, setCopied] = useState(null);
  const tr = useTranslator(lang);
  const mic = useDictation();
  const [picking, setPicking] = useState(null); // чей язык выбирают: 0 | 1
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "background" && stopSpeech());
    return () => {
      sub.remove();
      stopSpeech();
    };
  }, []);
  const nameOf = (code) => displayName("language", code, lang);

  function listen(i) {
    if (mic.listening) return mic.stop();
    stopSpeech(); // свой же голос в микрофон не нужен
    const pair = tr.speakAs(i);
    return mic.start(speechLang(pair[0]), { onText: tr.type, onDone: (text) => tr.run(text, pair), onError: tr.setError });
  }
  const Arrow = tr.side ? ArrowLeft : ArrowRight;
  const langButton = (i) => (
    <Pressable onPress={() => setPicking(i)} disabled={mic.listening} accessibilityRole="button" accessibilityLabel={`${t(tr.side === i ? "tr.from" : "tr.to")}: ${nameOf(tr.langs[i])}`} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: c.line, borderRadius: RADIUS.btn }}>
      <Text numberOfLines={1} style={{ flex: 1, ...FONT.heavy, fontSize: 15, color: c.ink }}>{nameOf(tr.langs[i])}</Text>
      <ChevronDown color={c.muted} size={16} />
    </Pressable>
  );

  return (
    <Screen title={t("tr.title")} subtitle={t("tr.sub")}>
      <Text accessibilityRole="header" style={{ ...FONT.bold, fontSize: 13, color: c.muted }}>{t("tr.ready")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {TRAVEL_PHRASES.map((p) => {
          const to = phraseTarget(lang, tr.langs);
          return (
            <PressScale key={p.en} accessibilityRole="button" disabled={mic.listening} onPress={() => tr.show({ from: lang, to, text: p[lang], result: p[to] })} style={{ height: 40, paddingHorizontal: 14, borderRadius: RADIUS.chip, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, justifyContent: "center" }}>
              <Text style={{ ...FONT.bold, fontSize: 13, color: c.ink }}>{p[lang]}</Text>
            </PressScale>
          );
        })}
      </ScrollView>
      <View style={{ gap: 12, padding: 14, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {langButton(0)}
          <IconButton label={`${t("tr.swap")}: ${nameOf(tr.from)} → ${nameOf(tr.to)}`} onPress={() => !mic.listening && tr.turn()}>
            <Arrow color={c.ink} size={18} />
          </IconButton>
          {langButton(1)}
        </View>
        <TextInput
          value={tr.text}
          onChangeText={tr.type}
          editable={!mic.listening}
          multiline
          maxLength={MAX_TEXT}
          placeholder={t("tr.input")}
          placeholderTextColor={c.muted}
          accessibilityLabel={t("tr.input")}
          style={{ minHeight: 96, textAlignVertical: "top", ...FONT.ui, fontSize: 20, color: c.ink }}
        />
        <Button title={t("tr.go")} onPress={() => tr.run()} disabled={!tr.text.trim() || tr.busy || mic.listening} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          {tr.langs.map((code, i) => {
            const on = mic.listening && tr.side === i;
            const off = mic.listening && !on;
            return (
              <Pressable
                key={i}
                onPress={() => listen(i)}
                disabled={off}
                accessibilityRole="button"
                accessibilityLabel={`${t(on ? "tr.stop" : "tr.mic")}: ${nameOf(code)}`}
                style={({ pressed }) => ({ flex: 1, height: 56, paddingHorizontal: 12, borderRadius: 28, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accent : c.card, opacity: off ? 0.5 : pressed ? 0.7 : 1 })}
              >
                {on ? <Square color={c.onDark} fill={c.onDark} size={18} /> : <Mic color={c.accentDark} size={20} />}
                <Text numberOfLines={1} style={{ flexShrink: 1, ...FONT.bold, fontSize: 13, color: on ? c.onDark : c.accentDark }}>{nameOf(code)}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text accessibilityLiveRegion="polite" style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t(mic.listening ? "tr.listening" : "tr.talk", { lang: nameOf(tr.from) })}</Text>
      </View>

      {tr.error && <Text accessibilityLiveRegion="polite" style={{ ...FONT.bold, fontSize: 13, color: c.danger }}>{t(`tr.err.${tr.error}`)}</Text>}
      {(tr.busy || tr.result) && (
        <View accessibilityLiveRegion="polite" style={{ gap: 10, padding: 18, borderRadius: RADIUS.card, backgroundColor: c.indigo }}>
          <Text selectable style={{ ...FONT.heavy, fontSize: 24, lineHeight: 31, color: c.onDark }}>{tr.result || "…"}</Text>
          {tr.result && ["ky", "ru"].includes(tr.to) && !READS_CYRILLIC.includes(lang) ? <Text style={{ ...FONT.ui, fontSize: 16, color: c.onDark, opacity: 0.8 }}>{toLatin(tr.result, tr.to)}</Text> : null}
          {tr.result ? (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <RoundButton
                on={speaking}
                Icon={Volume2}
                label={t("phrase.listen")}
                onPress={() => {
                  setSpeaking(true);
                  speakText(tr.result, () => setSpeaking(false), tr.to);
                }}
              />
              <RoundButton Icon={copied === tr.result ? Check : Copy} label={t(copied === tr.result ? "tr.copied" : "tr.copy")} onPress={() => Clipboard.setStringAsync(tr.result).then(() => setCopied(tr.result), () => {})} />
            </View>
          ) : null}
        </View>
      )}
      {tr.history.length > 0 && (
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text accessibilityRole="header" style={{ ...FONT.bold, fontSize: 13, color: c.muted }}>{t("tr.history")}</Text>
            <Pressable onPress={tr.clearHistory} hitSlop={10} accessibilityRole="button">
              <Text style={{ ...FONT.bold, fontSize: 13, color: c.accentDark }}>{t("tr.clear")}</Text>
            </Pressable>
          </View>
          <View style={cardBox(c)}>
            {tr.history.map((h, i) => (
              <Pressable key={`${h.from}-${h.to}-${h.text}`} onPress={() => tr.show(h)} disabled={mic.listening} accessibilityRole="button" style={{ gap: 2, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                <Text style={{ ...FONT.bold, fontSize: 15, color: c.ink }}>{h.result}</Text>
                <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{h.text}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{t("tr.note")}</Text>

      <Modal visible={picking !== null} animationType="slide" onRequestClose={() => setPicking(null)} presentationStyle={Platform.OS === "ios" ? "pageSheet" : undefined}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
          <View style={{ flexDirection: "row", alignItems: "center", padding: 16 }}>
            <Text style={{ flex: 1, ...FONT.heavy, fontSize: 17, color: c.ink }}>{t(tr.side === picking ? "tr.from" : "tr.to")}</Text>
            <IconButton label={t("common.back")} onPress={() => setPicking(null)}>
              <X color={c.ink} size={18} />
            </IconButton>
          </View>
          <FlatList
            data={LANGS}
            extraData={tr.langs}
            keyExtractor={(code) => code}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  tr.pick(picking, item);
                  setPicking(null);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: tr.langs[picking] === item }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 52, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: pressed ? c.hover : "transparent" })}
              >
                <Text style={{ flex: 1, ...FONT.bold, fontSize: 15, color: c.ink }}>{nameOf(item)}</Text>
                {tr.langs[picking] === item && <Check color={c.accent} size={18} />}
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}

function RoundButton({ Icon, label, onPress, on }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? c.accent : "rgba(255,255,255,0.3)", backgroundColor: on ? c.accent : "transparent", opacity: pressed ? 0.7 : 1 })}>
      <Icon color={c.onDark} size={20} />
    </Pressable>
  );
}
