import { useEffect, useState } from "react";
import { AppState, FlatList, Modal, Platform, Pressable, Share, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check, ChevronDown, Mic, Share2, Square, Volume2, X } from "lucide-react-native";
import { displayName } from "../../../src/i18n";
import { useSettings } from "../../../src/settings-context";
import { MAX_TEXT, SOURCES, TARGETS, speechLang, toLatin } from "../../../src/translate";
import { useTranslator } from "../../../src/useTranslator";
import { Screen } from "../../lib/Screen";
import { speakText, stopSpeech } from "../../lib/speech";
import { FONT, RADIUS, useColors } from "../../lib/theme";
import { Button, IconButton, Segmented } from "../../lib/ui";
import { useDictation } from "../../lib/useDictation";

const READS_CYRILLIC = ["ru", "ky", "kk"];

// «Переводчик» — как src/Translator.jsx: текст или голос на любом языке → кыргызский или русский
export default function TranslateScreen() {
  const { t, lang } = useSettings();
  const c = useColors();
  const tr = useTranslator(lang);
  const mic = useDictation();
  const [picking, setPicking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "background" && stopSpeech());
    return () => {
      sub.remove();
      stopSpeech();
    };
  }, []);
  const nameOf = (code) => (code === "auto" ? t("tr.auto") : displayName("language", code, lang));
  const heardLang = tr.from === "auto" ? lang : tr.from; // микрофон сам язык не узнаёт

  function listen() {
    if (mic.listening) return mic.stop();
    stopSpeech(); // свой же голос в микрофон не нужен
    tr.type("");
    return mic.start(speechLang(heardLang), { onText: tr.type, onDone: (text) => tr.run(text, tr.to, heardLang), onError: tr.setError });
  }

  return (
    <Screen title={t("tr.title")} subtitle={t("tr.sub")}>
      <View style={{ gap: 12, padding: 14, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
        <Pressable onPress={() => setPicking(true)} disabled={mic.listening} accessibilityRole="button" accessibilityLabel={`${t("tr.from")}: ${nameOf(tr.from)}`} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 }}>
          <Text style={{ ...FONT.bold, fontSize: 13, color: c.muted }}>{t("tr.from")}</Text>
          <Text numberOfLines={1} style={{ flex: 1, ...FONT.heavy, fontSize: 15, color: c.ink }}>{nameOf(tr.from)}</Text>
          <ChevronDown color={c.muted} size={18} />
        </Pressable>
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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable
            onPress={listen}
            accessibilityRole="button"
            accessibilityLabel={t(mic.listening ? "tr.stop" : "tr.mic")}
            style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: mic.listening ? c.accent : c.line, backgroundColor: mic.listening ? c.accent : c.card, opacity: pressed ? 0.7 : 1 })}
          >
            {mic.listening ? <Square color={c.onDark} fill={c.onDark} size={18} /> : <Mic color={c.accentDark} size={22} />}
          </Pressable>
          <View style={{ flex: 1 }}>
            <Button title={t("tr.go")} onPress={() => tr.run()} disabled={!tr.text.trim() || tr.busy || mic.listening} />
          </View>
        </View>
        <Text accessibilityLiveRegion="polite" style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t(mic.listening ? "tr.listening" : "tr.micLang", { lang: nameOf(heardLang) })}</Text>
      </View>

      <Segmented label={t("tr.to")} value={tr.to} onChange={tr.pickTo} options={TARGETS.map((code) => ({ value: code, label: nameOf(code) }))} />

      {tr.error && <Text accessibilityLiveRegion="polite" style={{ ...FONT.bold, fontSize: 13, color: c.danger }}>{t(`tr.err.${tr.error}`)}</Text>}
      {(tr.busy || tr.result) && (
        <View accessibilityLiveRegion="polite" style={{ gap: 10, padding: 18, borderRadius: RADIUS.card, backgroundColor: c.indigo }}>
          <Text selectable style={{ ...FONT.heavy, fontSize: 24, lineHeight: 31, color: c.onDark }}>{tr.result || "…"}</Text>
          {tr.result && !READS_CYRILLIC.includes(lang) ? <Text style={{ ...FONT.ui, fontSize: 16, color: c.onDark, opacity: 0.8 }}>{toLatin(tr.result, tr.to)}</Text> : null}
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
              <RoundButton Icon={Share2} label={t("map.poi.share")} onPress={() => Share.share({ message: tr.result }).catch(() => {})} />
            </View>
          ) : null}
        </View>
      )}
      <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{t("tr.note")}</Text>

      <Modal visible={picking} animationType="slide" onRequestClose={() => setPicking(false)} presentationStyle={Platform.OS === "ios" ? "pageSheet" : undefined}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
          <View style={{ flexDirection: "row", alignItems: "center", padding: 16 }}>
            <Text style={{ flex: 1, ...FONT.heavy, fontSize: 18, color: c.ink }}>{t("tr.from")}</Text>
            <IconButton label={t("common.back")} onPress={() => setPicking(false)}>
              <X color={c.ink} size={18} />
            </IconButton>
          </View>
          <FlatList
            data={["auto", ...SOURCES]}
            keyExtractor={(code) => code}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  tr.pickFrom(item);
                  setPicking(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: tr.from === item }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 52, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: pressed ? c.hover : "transparent" })}
              >
                <Text style={{ flex: 1, ...FONT.bold, fontSize: 15, color: c.ink }}>{nameOf(item)}</Text>
                {tr.from === item && <Check color={c.accent} size={18} />}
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
