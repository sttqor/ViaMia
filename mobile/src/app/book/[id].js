import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { BadgeCheck, Minus, Phone, Plus, User, Users } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { useContent } from "../../../../src/content-context";
import { useAuth } from "../../../../src/auth-context";
import { makeCode, upcomingDates } from "../../../../src/data";
import { durationMinutes, weekdayShort } from "../../../../src/i18n";
import { formatPhone, looksLikePhone } from "../../../../src/phone";
import { submitBookingRequest } from "../../../../src/api";
import { useStore } from "../../../lib/store";
import { Screen } from "../../../lib/Screen";
import { LoginForm } from "../../../lib/LoginForm";
import { Button, IconButton, PressScale, Ticker } from "../../../lib/ui";
import { FormError, Reveal, Slide } from "../../../lib/booking/parts";
import { spring } from "../../../lib/motion";
import { FONT, H, RADIUS, useColors } from "../../../lib/theme";

// день с ползунком: подложка переезжает к выбранной дате пружиной (layoutId="date-thumb" на сайте)
function DateRow({ dates, value, onChange, dayLabel }) {
  const c = useColors();
  const [boxes, setBoxes] = useState({});
  const x = useSharedValue(0);
  const seen = useRef(false);
  const box = boxes[value];
  useEffect(() => {
    if (!box) return;
    x.set(seen.current ? withTiming(box.x, spring(320)) : box.x);
    seen.current = true;
  }, [box, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {box && <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: box.width, height: box.height, borderRadius: 12, borderWidth: 1, borderColor: c.accent, backgroundColor: c.accentGlow }, thumb]} />}
      {dates.map((d, i) => {
        const on = d.key === value;
        return (
          <PressScale
            key={d.key}
            onPress={() => onChange(d.key)}
            onLayout={(e) => {
              const { x: bx, width, height } = e.nativeEvent.layout;
              setBoxes((b) => (b[d.key]?.x === bx && b[d.key]?.width === width ? b : { ...b, [d.key]: { x: bx, width, height } }));
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={{ width: 64, paddingVertical: 10, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: on && box ? "transparent" : on ? c.accent : c.line, backgroundColor: on ? (box ? "transparent" : c.accentGlow) : c.card }}
          >
            <Text style={{ fontFamily: FONT.bold, fontSize: 12, color: c.muted }}>{dayLabel(d, i)}</Text>
            <Text style={{ fontFamily: FONT.heavy, fontSize: 20, color: c.ink }}>{d.date.getDate()}</Text>
          </PressScale>
        );
      })}
    </ScrollView>
  );
}

// бронь-заявка — как src/views/Booking.jsx; только из аккаунта
export default function BookScreen() {
  const { id } = useLocalSearchParams();
  const raw = useContent().byId(String(id));
  const { t, loc, money, plural, fmtDuration, lang } = useSettings();
  const { enabled: authOn, user } = useAuth();
  const { account, setBookings, rememberContact } = useStore();
  const c = useColors();
  const dates = useMemo(() => upcomingDates(), []);
  const [date, setDate] = useState(dates[1]?.key || dates[0].key);
  const [guests, setGuests] = useState(2);
  // null — человек ещё не трогал поле: подставляем из аккаунта (он мог прийти позже — вошли прямо в форме)
  const [nameRaw, setName] = useState(null);
  const [contactRaw, setContact] = useState(null);
  const name = nameRaw ?? account?.name ?? "";
  const contact = contactRaw ?? account?.contact ?? "";
  const [sending, setSending] = useState(false);
  const [code] = useState(makeCode); // один код на форму: повтор после обрыва связи не создаст вторую заявку
  const inFlight = useRef(false); // двойной тап быстрее перерисовки: state ещё старый, ref — нет
  const [sendError, setSendError] = useState(false);
  const [tried, setTried] = useState(false);
  const [askLogin, setAskLogin] = useState(false);
  const nameRef = useRef(null);
  const contactRef = useRef(null);
  if (!raw) return <Screen title={t("common.nothing")} />;

  const exp = loc(raw);
  const total = exp.price == null ? null : exp.price * guests; // USD; null — цена по запросу
  const nameOk = name.trim().length >= 2;
  const contactOk = contact.trim().length >= 5;
  const canSubmit = nameOk && contactOk;
  const needLogin = authOn && !user;

  async function submit() {
    if (sending || inFlight.current) return;
    if (!canSubmit) {
      setTried(true);
      (nameOk ? contactRef : nameRef).current?.focus();
      return;
    }
    if (needLogin) {
      setAskLogin(true); // вход по коду, поля формы сохранятся
      return;
    }
    inFlight.current = true;
    setSending(true);
    setSendError(false);
    const entry = {
      exp: raw, date, guests, total, name: name.trim(), contact: contact.trim(),
      status: "pending", createdAt: new Date().toISOString(), code,
    };
    try {
      const { synced, id: rowId } = await submitBookingRequest(entry, lang);
      setBookings((b) => [{ ...entry, synced, id: rowId }, ...b]);
      rememberContact(entry);
      router.dismissAll();
      router.push(`/ticket/${entry.code}`);
    } catch (err) {
      console.warn("Заявка не отправилась", err);
      // лимит заявок в базе (04-hardening.sql): «rate_limited:7» — ждать 7 минут
      const wait = String(err?.message).match(/rate_limited:(\d+)/);
      setSendError(wait ? t("booking.errRate", { t: fmtDuration(Number(wait[1])) }) : t("booking.error"));
      inFlight.current = false;
      setSending(false);
    }
  }

  const label = (text) => <Text style={{ fontFamily: FONT.heavy, fontSize: 16, color: c.ink, marginTop: 4 }}>{text}</Text>;
  const field = (ref, Icon, value, set, placeholder, bad, extra) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: H.btn, paddingHorizontal: 14, borderRadius: RADIUS.btn, borderWidth: 1, borderColor: bad ? c.accent : c.line, backgroundColor: c.card }}>
      <Icon color={c.muted2} size={18} />
      <TextInput ref={ref} value={value} onChangeText={set} placeholder={placeholder} accessibilityLabel={placeholder} placeholderTextColor={c.muted} style={{ flex: 1, fontFamily: FONT.ui, fontSize: 16, color: c.ink }} {...extra} />
    </View>
  );
  const dayLabel = (d, i) => (i === 0 ? t("booking.today") : i === 1 ? t("booking.tomorrow") : weekdayShort(d.date, lang));
  const step = (limit, delta, labelKey, Icon) => (
    <View style={{ opacity: limit ? 0.4 : 1 }}>
      <IconButton label={t(labelKey)} onPress={() => !limit && setGuests((g) => Math.min(10, Math.max(1, g + delta)))}>
        <Icon color={c.ink} size={18} />
      </IconButton>
    </View>
  );

  // вход по коду: поля брони остаются в состоянии этого экрана и вернутся после входа
  if (askLogin && needLogin) {
    return (
      <Screen title={t("booking.title")}>
        <LoginForm note={t("booking.loginWhy")} />
        <Pressable onPress={() => setAskLogin(false)} accessibilityRole="button" style={{ alignItems: "center", padding: 12 }}>
          <Text style={{ fontFamily: FONT.bold, color: c.muted }}>{t("common.back")}</Text>
        </Pressable>
      </Screen>
    );
  }

  return (
    <Screen title={t("booking.title")}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center", padding: 10, borderRadius: RADIUS.btn, borderWidth: 1, borderColor: c.line, backgroundColor: c.bg2 }}>
        <Image source={exp.image} style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: FONT.heavy, fontSize: 15, color: c.ink }}>{exp.title}</Text>
          <Text style={{ fontFamily: FONT.ui, fontSize: 13, color: c.muted }}>{`${fmtDuration(durationMinutes(exp.duration))} · ${exp.place}`}</Text>
          {exp.agencyName ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
              <Text style={{ flexShrink: 1, fontFamily: FONT.ui, fontSize: 13, color: c.muted }}>{`${t("detail.organizer")}: ${exp.agencyName}`}</Text>
              {raw.agencyVerified && <BadgeCheck size={14} color={c.success} accessibilityLabel={t("label.verified")} />}
            </View>
          ) : null}
        </View>
      </View>

      {label(t("booking.when"))}
      <DateRow dates={dates} value={date} onChange={setDate} dayLabel={dayLabel} />

      {label(t("booking.guests"))}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: RADIUS.btn, backgroundColor: c.bg2 }}>
        <Users color={c.ink} size={16} />
        <View style={{ flex: 1, overflow: "hidden" }}>
          <Ticker value={plural("pl.guests", guests)} style={{ fontFamily: FONT.bold, fontSize: 15, color: c.ink }} />
        </View>
        {step(guests <= 1, -1, "booking.fewer", Minus)}
        {step(guests >= 10, 1, "booking.more", Plus)}
      </View>

      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", overflow: "hidden" }}>
        <Text style={{ fontFamily: FONT.ui, color: c.muted }}>
          {total == null ? plural("pl.guests", guests) : `${money(exp.price)} × ${plural("pl.guests", guests)}`}
        </Text>
        {total == null ? (
          <Text style={{ fontFamily: FONT.heavy, fontSize: 16, color: c.ink }}>{t("price.request")}</Text>
        ) : (
          <Ticker value={money(total)} style={{ fontFamily: FONT.heavy, fontSize: 18, color: c.ink }} />
        )}
      </View>

      {label(t("booking.contacts"))}
      {field(nameRef, User, name, setName, t("booking.name"), tried && !nameOk, { autoComplete: "name", textContentType: "name", maxLength: 80 })}
      {/* телефон — с маской (+996 (XXX) XX-XX-XX); @telegram и прочее остаётся как набрано */}
      {field(contactRef, Phone, contact, (v) => setContact(looksLikePhone(v) ? formatPhone(v) : v), t("booking.contact"), tried && !contactOk, { autoComplete: "tel", textContentType: "telephoneNumber", autoCapitalize: "none", maxLength: 120 })}
      <Text style={{ fontFamily: FONT.ui, fontSize: 13, lineHeight: 19, color: c.muted }}>{t("booking.note")}</Text>

      <Reveal show={Boolean(sendError)}><FormError>{sendError || t("booking.error")}</FormError></Reveal>
      <Reveal show={!canSubmit}>
        <Text accessibilityRole={tried ? "alert" : undefined} style={{ fontFamily: tried ? FONT.bold : FONT.ui, fontSize: 13, color: tried ? c.accentDark : c.muted }}>{t(tried && nameOk ? "booking.contactHint" : "booking.fillHint")}</Text>
      </Reveal>

      <Slide style={{ gap: 8 }}>
        {needLogin && <Text style={{ fontFamily: FONT.ui, fontSize: 13, color: c.muted }}>{t("booking.loginWhy")}</Text>}
        <Button
          disabled={sending}
          onPress={submit}
          title={sending ? t("booking.sending") : needLogin ? t("booking.loginFirst") : total == null ? t("booking.submitRequest") : t("booking.submit", { total: money(total) })}
        />
      </Slide>
    </Screen>
  );
}
