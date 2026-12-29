// Чат «туристов рядом» — как NearbyChat в src/NearbyChat.jsx. Без ?to — список разговоров,
// с ?to=<id>&name=…&avatar=… — разговор. Логика общая: src/useNearbyChat.js.
import { useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Ban, Flag, SendHorizontal } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useAuth } from "../../../src/auth-context";
import { useNearby } from "../../../src/useNearby";
import { useNearbyChat } from "../../../src/useNearbyChat";
import { Screen } from "../../lib/Screen";
import { BackButton, IconButton } from "../../lib/ui";
import { Avatar } from "../../lib/map/Nearby";
import { ReportSheet } from "../../lib/ReportSheet";
import { FONT, RADIUS, useColors } from "../../lib/theme";

export default function NearChatScreen() {
  const { to, name, avatar } = useLocalSearchParams();
  const { user } = useAuth();
  const chat = useNearbyChat(user?.id, !!user);
  const { t } = useSettings();
  const c = useColors();
  const [unblocking, setUnblocking] = useState(false);

  if (to) return <Thread chat={chat} userId={user?.id} peer={String(to)} name={name} avatar={avatar} />;
  return (
    <Screen title={t("near.chat")}>
      {chat.threads.length === 0 ? (
        <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted, textAlign: "center", paddingVertical: 8 }}>{t("near.chatEmpty")}</Text>
      ) : (
        chat.threads.map((x) => (
          <Pressable
            key={x.peer}
            accessibilityRole="button"
            accessibilityLabel={x.name || t("near.anon")}
            onPress={() => router.push({ pathname: "/near-chat", params: { to: x.peer, name: x.name || "", avatar: x.avatar || "" } })}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: pressed ? c.bg2 : c.card })}
          >
            <Avatar p={{ name: x.name, avatar_url: x.avatar }} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{x.name || t("near.anon")}</Text>
              <Text numberOfLines={1} style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{x.msgs.at(-1).body}</Text>
            </View>
            {x.unread > 0 ? (
              <View style={{ minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: c.accent }}>
                <Text style={{ ...FONT.heavy, fontSize: 11, color: c.onDark }}>{x.unread}</Text>
              </View>
            ) : null}
          </Pressable>
        ))
      )}
      {chat.blockedCount > 0 ? (
        <Pressable
          disabled={unblocking}
          accessibilityRole="button"
          onPress={() => {
            setUnblocking(true);
            chat.unblockAll().finally(() => setUnblocking(false));
          }}
          style={{ alignSelf: "center", paddingVertical: 10, opacity: unblocking ? 0.5 : 1 }}
        >
          <Text style={{ ...FONT.bold, fontSize: 13, color: c.muted }}>{t("near.unblockAll", { n: chat.blockedCount })}</Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

// разговор: шапка, сообщения снизу вверх (прилипают к последнему), поле ввода прижато к клавиатуре
function Thread({ chat, userId, peer, name, avatar }) {
  const { t, locale } = useSettings();
  const c = useColors();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);
  const [sure, setSure] = useState(false);
  const [reporting, setReporting] = useState(null); // жалоба: { kind, id }
  const list = useRef(null);
  // писать можно, только пока собеседник виден на карте (так решает база)
  const online = useNearby(userId, null).people.some((p) => p.user_id === peer);
  const thread = chat.threads.find((x) => x.peer === peer);
  const msgs = thread?.msgs || [];
  const title = thread?.name || name || t("near.anon");
  const { markRead } = chat;
  const last = msgs.at(-1)?.id;
  useEffect(() => {
    markRead(peer);
  }, [peer, last, markRead]);

  async function send() {
    const body = text.trim();
    if (!body || sending || !online) return;
    setSending(true);
    setError(false);
    try {
      await chat.send(peer, body);
      setText("");
    } catch {
      setError(true);
    } finally {
      setSending(false);
    }
  }

  async function block() {
    if (!sure) return setSure(true);
    try {
      await chat.block(peer);
      router.back();
    } catch {
      setError(true);
    }
  }

  const time = (iso) => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const canSend = online && !!text.trim() && !sending;

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line }}>
        <BackButton />
        <Avatar p={{ name: title, avatar_url: thread?.avatar || avatar || null }} />
        <Text numberOfLines={1} style={{ flex: 1, ...FONT.heavy, fontSize: 17, color: c.ink }}>{title}</Text>
        <Pressable onPress={() => setReporting({ kind: "nearby", id: peer })} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("rep.open")} style={{ padding: 8 }}>
          <Flag color={c.muted} size={16} />
        </Pressable>
        <Pressable onPress={block} hitSlop={6} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8 }}>
          <Ban color={sure ? c.accentDark : c.muted} size={14} />
          <Text style={{ ...FONT.bold, fontSize: 13, color: sure ? c.accentDark : c.muted }}>{t(sure ? "near.blockSure" : "near.block")}</Text>
        </Pressable>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <FlatList
          ref={list}
          data={msgs}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 16, gap: 8, flexGrow: 1, justifyContent: "flex-end" }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={<Text style={{ ...FONT.ui, fontSize: 13, color: c.muted, textAlign: "center" }}>{t("near.chatHint")}</Text>}
          renderItem={({ item: m }) => {
            const mine = m.to_id === peer;
            return (
              <View style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "85%", padding: 10, borderRadius: 16, backgroundColor: mine ? c.solid : c.bg2, gap: 2 }}>
                <Text style={{ ...FONT.ui, fontSize: 15, lineHeight: 20, color: mine ? c.onSolid : c.ink }}>{m.body}</Text>
                <Text style={{ ...FONT.ui, fontSize: 11, color: mine ? c.onSolid : c.muted, opacity: 0.8 }}>{time(m.created_at)}</Text>
              </View>
            );
          }}
        />
        {error ? <Text accessibilityRole="alert" style={{ ...FONT.bold, color: c.accentDark, paddingHorizontal: 16, paddingBottom: 6 }}>{t("near.chatError")}</Text> : null}
        {!online ? <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted, textAlign: "center", paddingHorizontal: 16, paddingBottom: 6 }}>{t("near.offline")}</Text> : null}
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, borderTopWidth: 1, borderTopColor: c.line }}>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            maxLength={500}
            editable={online}
            placeholder={t("chat.placeholder")}
            placeholderTextColor={c.muted}
            accessibilityLabel={t("chat.placeholder")}
            style={{ flex: 1, minHeight: 44, maxHeight: 120, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, borderRadius: RADIUS.btn, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, ...FONT.ui, fontSize: 15, color: c.ink, opacity: online ? 1 : 0.5 }}
          />
          <IconButton label={t("chat.send")} onPress={send}>
            <SendHorizontal color={canSend ? c.accent : c.muted} size={18} />
          </IconButton>
        </View>
      </KeyboardAvoidingView>
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
    </SafeAreaView>
  );
}
