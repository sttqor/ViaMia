import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AppState, FlatList, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import { Check, CheckCheck, Clock, Copy, CornerUpLeft, Flag, Languages, MapPin, Pencil, SendHorizontal, Smile, Ticket, Trash2, X } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { useAuth } from "../../../../src/auth-context";
import { fetchTrip } from "../../../../src/booking/booking-api";
import { useBookingChat } from "../../../../src/booking/useBookingChat";
import { AGENCY_QUICK, CLOSED, EMOJI, freshStatus, myReaction, QUICK, REACTIONS, tickOf, TRIP_QUICK } from "../../../../src/booking/chat-state";
import { foreignScript, pointOf, pointText, useMessageTranslate } from "../../../../src/booking/chat-extras";
import { twoGisPlace } from "../../../../src/twogis";
import { getPosition } from "../../../lib/map/position";
import { useStore } from "../../../lib/store";
import { BackButton, Button, PressScale } from "../../../lib/ui";
import { Toast } from "../../../lib/Toast";
import { ReportSheet } from "../../../lib/ReportSheet";
import { EnterText, EnterView } from "../../../lib/Enter";
import { fadeIn } from "../../../lib/motion";
import { FONT, RADIUS, useColors } from "../../../lib/theme";

const HIGHLIGHT_MS = 1000;
const MENU_CLOSE_MS = 400; // ios не откроет второе окно, пока закрывается первое

const clock = (iso, locale) => {
  try {
    return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return "";
  }
};

// пузырь одного сообщения: свои справа (акцент), чужие слева (карточка с рамкой)
const Bubble = memo(function Bubble({ m, me, side, readState, quoted, highlighted, authorOf, onLong, onRetry, onQuote, onReact, onTranslate, tr, lang, userId, c, t, locale }) {
  const deleted = Boolean(m.deleted_at);
  const tick = me ? tickOf(m, side, readState) : null;
  const fg = me ? c.onDark : c.ink;
  const sub = me ? c.onDark : c.muted;
  const reactions = Object.entries(m.reactions || {}).filter(([, ids]) => ids.length);
  const point = deleted ? null : pointOf(m.body);
  const translated = tr?.of === m.body ? tr : null; // текст исправили — старый перевод не показываем
  const canTranslate = !me && !deleted && !point && (translated || foreignScript(m.body, lang));
  const TickIcon = tick === "read" ? CheckCheck : tick === "sending" ? Clock : Check;
  return (
    <View style={{ alignSelf: me ? "flex-end" : "flex-start", maxWidth: "82%", marginVertical: 3 }}>
      <Pressable
        onLongPress={deleted ? undefined : () => onLong(m)}
        onPress={m.failed ? () => onRetry(m) : undefined}
        delayLongPress={280}
        accessibilityLabel={deleted ? t("chat.deleted") : m.body}
        style={{
          paddingTop: 8,
          paddingBottom: 6,
          paddingHorizontal: 12,
          gap: 3,
          borderWidth: me ? 0 : 1,
          borderColor: highlighted ? c.accent : c.line,
          backgroundColor: me ? c.accent : c.card,
          borderTopLeftRadius: 18,
          borderTopRightRadius: 18,
          borderBottomRightRadius: me ? 4 : 18,
          borderBottomLeftRadius: me ? 18 : 4,
          opacity: highlighted ? 0.7 : 1,
        }}
      >
        {!me && <Text style={{ ...FONT.bold, fontSize: 11, color: c.accentDark }}>{authorOf(m)}</Text>}
        {m.reply_to && !deleted ? (
          <Pressable
            onPress={() => quoted && onQuote(quoted.id)}
            style={{ borderLeftWidth: 3, borderLeftColor: me ? c.onDark : c.accent, paddingLeft: 8, paddingVertical: 2, marginBottom: 2, opacity: 0.9 }}
          >
            <Text numberOfLines={1} style={{ ...FONT.bold, fontSize: 11, color: me ? c.onDark : c.accentDark }}>{quoted ? authorOf(quoted) : ""}</Text>
            <Text numberOfLines={2} style={{ ...FONT.ui, fontSize: 13, color: fg }}>{quoted && !quoted.deleted_at ? quoted.body : t("chat.deleted")}</Text>
          </Pressable>
        ) : null}
        {point ? (
          <Pressable onPress={() => Linking.openURL(twoGisPlace(point.lat, point.lng)).catch(() => {})} onLongPress={() => onLong(m)} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 32 }}>
            <MapPin size={16} color={fg} />
            <Text style={{ ...FONT.bold, fontSize: 15, color: fg, textDecorationLine: "underline" }}>{t("chat.pointOpen")}</Text>
          </Pressable>
        ) : (
          <Text style={{ ...FONT.ui, fontSize: 15, lineHeight: 20, color: fg, fontStyle: deleted ? "italic" : "normal", opacity: deleted ? 0.75 : 1 }}>
            {deleted ? t("chat.deleted") : m.body}
          </Text>
        )}
        {translated?.text || translated?.error ? (
          <Text style={{ paddingTop: 6, borderTopWidth: 1, borderTopColor: c.line, ...FONT.ui, fontSize: 13, lineHeight: 18, color: fg }}>{translated.text || t(translated.error)}</Text>
        ) : null}
        {canTranslate ? (
          <Pressable onPress={() => onTranslate(m)} disabled={translated?.busy} hitSlop={8} accessibilityRole="button" style={{ alignSelf: "flex-start", paddingVertical: 4 }}>
            <Text style={{ ...FONT.bold, fontSize: 11, color: c.accentDark }}>{t(translated?.busy ? "chat.trBusy" : translated?.text ? "chat.trHide" : "chat.trShow")}</Text>
          </Pressable>
        ) : null}
        <View style={{ flexDirection: "row", alignSelf: "flex-end", alignItems: "center", gap: 4 }}>
          {m.edited_at && !deleted ? <Text style={{ ...FONT.ui, fontSize: 11, color: sub, opacity: 0.8 }}>{t("chat.edited")}</Text> : null}
          <Text style={{ ...FONT.ui, fontSize: 11, color: sub, opacity: 0.8 }}>{clock(m.created_at, locale)}</Text>
          {me && tick && tick !== "failed" ? <TickIcon size={13} color={c.onDark} style={{ opacity: tick === "read" ? 1 : 0.7 }} /> : null}
        </View>
      </Pressable>
      {m.failed ? (
        <Pressable onPress={() => onRetry(m)} accessibilityRole="button">
          <Text style={{ ...FONT.bold, fontSize: 11, color: c.danger, textAlign: me ? "right" : "left", marginTop: 2 }}>{t("chat.retry")}</Text>
        </Pressable>
      ) : null}
      {reactions.length > 0 && !deleted ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: -4, justifyContent: me ? "flex-end" : "flex-start", paddingHorizontal: 6 }}>
          {reactions.map(([emoji, ids]) => {
            const mineR = ids.includes(userId);
            return (
              <Pressable
                key={emoji}
                onPress={() => onReact(m.id, emoji)}
                style={{ flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 7, height: 24, borderRadius: 12, borderWidth: 1, borderColor: mineR ? c.accent : c.line, backgroundColor: mineR ? c.accentGlow : c.card }}
              >
                <Text style={{ fontSize: 11 }}>{emoji}</Text>
                <Text style={{ ...FONT.bold, fontSize: 11, color: c.ink }}>{ids.length}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
});

const onAppState = (cb) => {
  const sub = AppState.addEventListener("change", cb);
  return () => sub.remove();
};
const isActive = () => AppState.currentState === "active";

export default function ChatScreen() {
  const { id, code, side: sideParam, name, title: titleParam, date: dateParam, status: statusParam } = useLocalSearchParams();
  const side = sideParam === "agency" ? "agency" : "tourist";
  const { t, loc, locale, lang, fmtDate } = useSettings();
  const { user } = useAuth();
  const { bookings } = useStore();
  const c = useColors();

  const stored = side === "tourist" ? bookings.find((b) => b.id === id || b.code === code) : null;
  const [trip, setTrip] = useState(null);
  useEffect(() => {
    if (side !== "tourist" || !user || !id) return undefined;
    let off = false;
    fetchTrip(id).then((d) => !off && setTrip(d)).catch(() => {});
    return () => {
      off = true;
    };
  }, [side, user, id]);

  const booking = useMemo(() => (stored ? { id, createdAt: stored.createdAt, updatedAt: stored.updatedAt, status: stored.status } : null), [stored, id]);
  const visible = useSyncExternalStore(onAppState, isActive);
  const chat = useBookingChat({ bookingId: id, side, booking, visible });
  const { items, byId, error, reload, readState, userId, mine, send, retry, edit, remove, react } = chat;

  const [translations, translate] = useMessageTranslate(lang);

  const status = freshStatus(trip?.status, chat.status, statusParam) || "pending";
  const closed = CLOSED.includes(status);
  const tourTitle = stored ? loc(stored.exp).title : titleParam;
  const tourDate = stored?.date || dateParam;
  const ticketCode = code || stored?.code;
  const peer = side === "tourist" ? trip?.agency?.name || t("chat.agency") : name || t("chat.tourist");
  const statusTone = status === "confirmed" || status === "done" ? c.success : closed ? c.muted : c.accent;
  const statusKey = status === "confirmed" || status === "done" ? "chat.statusConfirmed" : closed ? "chat.statusClosed" : "chat.statusPending";

  const [text, setText] = useState("");
  const textRef = useRef(text);
  useEffect(() => {
    textRef.current = text;
  });
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [menu, setMenu] = useState(null);
  const [reporting, setReporting] = useState(null); // жалоба: { kind, id }
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [lit, setLit] = useState(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const hideToast = useCallback(() => setToast(null), []);

  const data = useMemo(() => (items ? [...items].reverse() : []), [items]);
  const authorOf = useCallback(
    (m) => (mine(m) ? t("chat.you") : m.from_guide ? t("chat.guide") : m.from_agency ? t("chat.agency") : t("chat.tourist")),
    [mine, t]
  );

  const jumpTo = useCallback(
    (msgId) => {
      const i = data.findIndex((x) => x.id === msgId);
      if (i < 0) return;
      listRef.current?.scrollToIndex({ index: i, viewPosition: 0.5, animated: true });
      setLit(msgId);
      setTimeout(() => setLit(null), HIGHLIGHT_MS);
    },
    [data]
  );

  const fail = useCallback(() => setToast(t("chat.actionFailed")), [t]);
  const onReact = useCallback((msgId, emoji) => react(msgId, emoji).then((ok) => !ok && fail()), [react, fail]);
  const onRetry = useCallback((m) => retry(m), [retry]);

  async function submit() {
    const body = text.trim();
    if (!body) return;
    setText("");
    setEmojiOpen(false);
    if (editing) {
      const e = editing;
      setEditing(null);
      if (!(await edit(e.id, body))) {
        fail();
        if (textRef.current) return; // пока ждали ответа, начали писать новое — его не трогаем
        setEditing(e); // правку не теряем
        setText(body);
      }
      return;
    }
    const r = replyTo;
    setReplyTo(null);
    send(body, r?.id || null);
  }

  const quick = (key) => send(t(key));
  // готовый ответ — в поле, а не сразу в чат: его поправят под туриста
  const insert = (key) => {
    setText((v) => (v.trim() ? `${v.trimEnd()} ${t(key)}` : t(key)));
    inputRef.current?.focus();
  };
  // точку только вставляем: отправляет человек сам
  const addPoint = async () => {
    setToast(t("chat.pointFind"));
    const p = await getPosition();
    if (p) setText(pointText(p));
    else setToast(t("nav.geoDenied"));
  };
  const cancelCompose = () => {
    setReplyTo(null);
    setEditing(null);
    if (editing) setText("");
  };

  const renderItem = useCallback(
    ({ item: m }) => {
      if (m.system) {
        return (
          <View style={{ alignSelf: "center", marginVertical: 8, paddingVertical: 4, paddingHorizontal: 12, borderRadius: RADIUS.chip, backgroundColor: c.bg2 }}>
            <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted, textAlign: "center" }}>{t(m.system)}</Text>
          </View>
        );
      }
      return (
        <Bubble
          m={m}
          me={mine(m)}
          side={side}
          readState={readState}
          quoted={m.reply_to ? byId.get(m.reply_to) : null}
          highlighted={lit === m.id}
          authorOf={authorOf}
          onLong={setMenu}
          onRetry={onRetry}
          onQuote={jumpTo}
          onReact={onReact}
          onTranslate={translate}
          tr={translations[m.id]}
          lang={lang}
          userId={userId}
          c={c}
          t={t}
          locale={locale}
        />
      );
    },
    [mine, side, readState, byId, lit, authorOf, onRetry, jumpTo, onReact, translate, translations, lang, userId, c, t, locale]
  );

  const empty = items && items.filter((x) => !x.system).length === 0;
  const quicks = editing ? null : side === "agency" ? AGENCY_QUICK : empty ? QUICK : statusKey === "chat.statusConfirmed" ? TRIP_QUICK : null;
  const act = (fn) => () => {
    const m = menu;
    setMenu(null);
    if (m) fn(m);
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line, backgroundColor: c.card }}>
          <BackButton />
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ ...FONT.heavy, fontSize: 15, color: c.onDark }}>{peer.trim().charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{peer}</Text>
            {ticketCode ? <Text numberOfLines={1} style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{t("chat.booking", { code: ticketCode })}</Text> : null}
          </View>
          {side === "tourist" && ticketCode ? (
            <PressScale
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/ticket/[code]", params: { code: ticketCode } })}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 12, borderRadius: RADIUS.chip, backgroundColor: c.fill }}
            >
              <Ticket size={15} color={c.ink} />
              <Text style={{ ...FONT.heavy, fontSize: 13, color: c.ink }}>{t("chat.ticket")}</Text>
            </PressScale>
          ) : null}
        </View>

        {tourTitle ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line, backgroundColor: c.bg2 }}>
            <Text numberOfLines={1} style={{ flexShrink: 1, ...FONT.heavy, fontSize: 13, color: c.ink }}>{tourTitle}</Text>
            {tourDate ? <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{fmtDate(tourDate)}</Text> : null}
            <View style={{ marginLeft: "auto", paddingHorizontal: 10, paddingVertical: 2, borderRadius: RADIUS.chip, borderWidth: 1, borderColor: statusTone }}>
              <Text style={{ ...FONT.bold, fontSize: 11, color: statusTone }}>{t(statusKey)}</Text>
            </View>
          </View>
        ) : null}

        <View style={{ flex: 1 }}>
          {items === null && !error ? (
            <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted, textAlign: "center", padding: 24 }}>{t("chat.loading")}</Text>
          ) : null}
          {items === null && error ? (
            <View style={{ padding: 24, gap: 12 }}>
              <Text style={{ ...FONT.bold, color: c.danger, textAlign: "center" }}>{t("chat.loadError")}</Text>
              <Button secondary title={t("status.retry")} onPress={reload} />
            </View>
          ) : null}
          {empty ? (
            <EnterView entering={fadeIn(200)} pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 72, alignSelf: "center", justifyContent: "center", maxWidth: 260, gap: 6 }}>
              <Text style={{ ...FONT.heavy, fontSize: 17, color: c.ink, textAlign: "center" }}>{t(side === "agency" ? "chat.emptyAgency" : "chat.helloTitle")}</Text>
              {side === "tourist" ? <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 19, color: c.muted, textAlign: "center" }}>{t("chat.helloText")}</Text> : null}
            </EnterView>
          ) : null}
          <FlatList
            ref={listRef}
            inverted
            data={data}
            keyExtractor={(m) => m.id}
            renderItem={renderItem}
            extraData={lit}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8 }}
            onScrollToIndexFailed={(info) => setTimeout(() => listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: true }), 60)}
            style={{ flex: 1 }}
          />
        </View>

        {closed ? (
          <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted, textAlign: "center", padding: 14, borderTopWidth: 1, borderTopColor: c.line }}>{t("chat.closed")}</Text>
        ) : (
          <View style={{ borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.card }}>
            {quicks ? (
              <FlatList
                horizontal
                accessibilityLabel={t("chat.templates")}
                data={quicks}
                keyExtractor={(k) => k}
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingTop: 10 }}
                style={{ flexGrow: 0 }}
                renderItem={({ item: k }) => (
                  <PressScale accessibilityRole="button" onPress={() => (quicks === QUICK ? quick(k) : insert(k))} style={{ height: 36, paddingHorizontal: 14, borderRadius: RADIUS.chip, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, justifyContent: "center" }}>
                    <Text style={{ ...FONT.ui, fontSize: 13, color: c.ink }}>{t(k)}</Text>
                  </PressScale>
                )}
              />
            ) : null}
            {replyTo || editing ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingTop: 10 }}>
                {editing ? <Pencil size={16} color={c.accent} /> : <CornerUpLeft size={16} color={c.accent} />}
                <View style={{ flex: 1, borderLeftWidth: 3, borderLeftColor: c.accent, paddingLeft: 8 }}>
                  <Text numberOfLines={1} style={{ ...FONT.bold, fontSize: 11, color: c.accentDark }}>{editing ? t("chat.editing") : authorOf(replyTo)}</Text>
                  <Text numberOfLines={1} style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{(editing || replyTo).body}</Text>
                </View>
                <Pressable onPress={cancelCompose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("chat.cancel")}>
                  <X size={18} color={c.muted} />
                </Pressable>
              </View>
            ) : null}
            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 10 }}>
              <Pressable onPress={() => setEmojiOpen((v) => !v)} accessibilityRole="button" accessibilityLabel={t("chat.emoji")} accessibilityState={{ expanded: emojiOpen }} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: emojiOpen ? c.accent : c.line, backgroundColor: c.card, alignItems: "center", justifyContent: "center" }}>
                <Smile size={20} color={emojiOpen ? c.accent : c.ink} />
              </Pressable>
              {!editing && !text ? (
                <Pressable onPress={addPoint} accessibilityRole="button" accessibilityLabel={t("chat.point")} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, alignItems: "center", justifyContent: "center" }}>
                  <MapPin size={20} color={c.ink} />
                </Pressable>
              ) : null}
              <TextInput
                ref={inputRef}
                value={text}
                onChangeText={setText}
                onFocus={() => setEmojiOpen(false)}
                multiline
                rows={1}
                maxLength={2000}
                placeholder={t("chat.placeholder")}
                placeholderTextColor={c.muted}
                accessibilityLabel={t("chat.placeholder")}
                style={{ flex: 1, minHeight: 44, maxHeight: 120, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, borderRadius: 22, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.bg, ...FONT.ui, fontSize: 16, color: c.ink }}
              />
              <Pressable
                onPress={submit}
                disabled={!text.trim()}
                accessibilityRole="button"
                accessibilityLabel={editing ? t("chat.save") : t("chat.send")}
                style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: text.trim() ? c.accent : c.fill }}
              >
                {editing ? <Check size={20} color={c.onDark} /> : <SendHorizontal size={20} color={text.trim() ? c.onDark : c.muted2} />}
              </Pressable>
            </View>
            {emojiOpen ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, paddingHorizontal: 12, paddingBottom: 12 }}>
                {EMOJI.map((e) => (
                  <Pressable key={e} onPress={() => setText((v) => v + e)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: c.bg2 }}>
                    <Text style={{ fontSize: 22 }}>{e}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        )}
      </KeyboardAvoidingView>

      <Modal visible={Boolean(menu)} transparent animationType="fade" onRequestClose={() => setMenu(null)} statusBarTranslucent>
        <Pressable style={{ flex: 1 }} onPress={() => setMenu(null)} accessibilityLabel={t("chat.cancel")}>
          <BlurView intensity={40} tint="default" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.toast, opacity: 1 }} />
          {menu ? (
            <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 24, gap: 10 }} pointerEvents="box-none">
              <EnterView entering={fadeIn(160)} style={{ alignSelf: mine(menu) ? "flex-end" : "flex-start", flexDirection: "row", gap: 4, padding: 6, borderRadius: RADIUS.chip, backgroundColor: c.card }}>
                {REACTIONS.map((e) => {
                  const picked = myReaction(menu.reactions, userId) === e;
                  return (
                    <Pressable
                      key={e}
                      onPress={() => {
                        setMenu(null);
                        onReact(menu.id, e);
                      }}
                      style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: picked ? c.bg2 : "transparent" }}
                    >
                      <Text style={{ fontSize: 24 }}>{e}</Text>
                    </Pressable>
                  );
                })}
              </EnterView>
              <EnterView entering={fadeIn(160)} style={{ alignSelf: mine(menu) ? "flex-end" : "flex-start", maxWidth: "85%", paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18, backgroundColor: mine(menu) ? c.accent : c.card }}>
                <EnterText numberOfLines={6} style={{ ...FONT.ui, fontSize: 15, lineHeight: 20, color: mine(menu) ? c.onDark : c.ink }}>{menu.body}</EnterText>
              </EnterView>
              <EnterView entering={fadeIn(160)} style={{ alignSelf: mine(menu) ? "flex-end" : "flex-start", minWidth: 220, borderRadius: 16, backgroundColor: c.card, overflow: "hidden" }}>
                {[
                  !closed && { key: "reply", Icon: CornerUpLeft, label: t("chat.reply"), run: (m) => { setEditing(null); setReplyTo(m); } },
                  mine(menu) && !menu.tmp && !closed && { key: "edit", Icon: Pencil, label: t("chat.edit"), run: (m) => { setReplyTo(null); setEditing(m); setText(m.body); } },
                  !mine(menu) && { key: "tr", Icon: Languages, label: t("chat.trShow"), run: translate },
                  { key: "copy", Icon: Copy, label: t("chat.copy"), run: (m) => Clipboard.setStringAsync(m.body).then(() => setToast(t("chat.copied")), fail) },
                  mine(menu) && !menu.tmp && { key: "del", Icon: Trash2, label: t("chat.delete"), danger: true, run: (m) => remove(m.id).then((ok) => !ok && fail()) },
                  !mine(menu) && { key: "report", Icon: Flag, label: t("rep.open"), danger: true, run: (m) => setTimeout(() => setReporting({ kind: "message", id: m.id }), MENU_CLOSE_MS) },
                ]
                  .filter(Boolean)
                  .map((a, i) => (
                    <Pressable key={a.key} onPress={act(a.run)} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, height: 48, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                      <Text style={{ ...FONT.bold, fontSize: 15, color: a.danger ? c.danger : c.ink }}>{a.label}</Text>
                      <a.Icon size={18} color={a.danger ? c.danger : c.muted} />
                    </Pressable>
                  ))}
              </EnterView>
            </View>
          ) : null}
        </Pressable>
      </Modal>

      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
      <Toast show={Boolean(toast)} onHide={hideToast}>{toast || ""}</Toast>
    </SafeAreaView>
  );
}
