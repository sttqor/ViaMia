import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { BadgeCheck, Minus, Phone, Plus, User, Users } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { useContent } from "../../../../src/content-context";
import { useAuth } from "../../../../src/auth-context";
import { makeCode, upcomingDates } from "../../../../src/data";
import { durationMinutes, weekdayShort } from "../../../../src/i18n";
import { startTimes } from "../../../../src/start-times";
import { readContact, typeContact } from "../../../../src/contact";
import { submitBookingRequest, paymentsOn } from "../../../../src/api";
import { bookingErrorText, guestsMax, isDayFull, isStaleTour } from "../../../../src/booking/booking-request";
import { dayNote, dayText, pickSlot, seatsAt, seatsOn } from "../../../../src/booking/seats";
import { useSeats } from "../../../../src/booking/useSeats";
import { payRows } from "../../../../src/booking/trip-time";
import { track } from "../../../../src/track";
import { useStore } from "../../../lib/store";
import { Screen } from "../../../lib/Screen";
import { LoginForm } from "../../../lib/LoginForm";
import { Button, IconButton, Ticker } from "../../../lib/ui";
import { FormError, Reveal, Slide } from "../../../lib/booking/parts";
import { DateRow, TimeRow } from "../../../lib/booking/DateRow";
import { FONT, H, RADIUS, useColors } from "../../../lib/theme";

// бронь-заявка — как src/views/Booking.jsx; только из аккаунта
export default function BookScreen() {
  const { id } = useLocalSearchParams();
  const { byId, refresh } = useContent();
  const raw = byId(String(id));
  const settings = useSettings();
  const { t, loc, money, bookingFee, plural, fmtDate, fmtDuration, lang } = settings;
  const { enabled: authOn, user } = useAuth();
  const { account, setBookings, rememberContact } = useStore();
  const c = useColors();
  const dates = useMemo(() => upcomingDates(), []);
  const times = startTimes(raw);
  const [seatsOf, reloadSeats] = useSeats([raw]);
  const seats = seatsOf[raw?.id];
  const [dayPicked, setDate] = useState(null); // null — ещё не выбирали: стоим на первом свободном дне
  const [timePicked, setStartTime] = useState(null);
  const { date, time: startTime, left } = pickSlot({ seats, dates, times, date: dayPicked, time: timePicked });
  const [wanted, setGuests] = useState(2);
  const groupMost = guestsMax(raw ? [raw] : []);
  const most = Math.min(groupMost, Math.max(1, left));
  const guests = Math.min(wanted, most);
  const leftText = dayText(left, groupMost, settings);
  // null — человек ещё не трогал поле: подставляем из аккаунта (он мог прийти позже — вошли прямо в форме)
  const [nameRaw, setName] = useState(null);
  const [contactRaw, setContact] = useState(null);
  const name = nameRaw ?? account?.name ?? "";
  const contact = contactRaw ?? account?.contact ?? "";
  const [sending, setSending] = useState(false);
  const [code] = useState(makeCode); // один код на форму: повтор после обрыва связи не создаст вторую заявку
  const inFlight = useRef(false); // двойной тап быстрее перерисовки: state ещё старый, ref — нет
  const [sendError, setSendError] = useState(null); // сама ошибка: текст — при показе, по свежему туру
  const [tried, setTried] = useState(false);
  const [askLogin, setAskLogin] = useState(false);
  const nameRef = useRef(null);
  const contactRef = useRef(null);
  useEffect(() => track("booking_start", raw?.id), [raw?.id]);
  if (!raw) return <Screen title={t("common.nothing")} />;

  const exp = loc(raw);
  const total = exp.price == null ? null : exp.price * guests; // USD; null — цена по запросу
  const nameOk = name.trim().length >= 2;
  const contactOk = readContact(contact) !== null;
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
    setSendError(null);
    const entry = {
      exp: raw, date, startTime, guests, total, name: name.trim(), contact: readContact(contact),
      status: "pending", createdAt: new Date().toISOString(), code,
    };
    try {
      const { synced, id: rowId } = await submitBookingRequest(entry, lang);
      setBookings((b) => [{ ...entry, synced, id: rowId }, ...b.filter((x) => x.code !== code)]);
      rememberContact(entry);
      router.dismissAll();
      router.push(`/ticket/${entry.code}`);
    } catch (err) {
      console.warn("Заявка не отправилась", err);
      if (isStaleTour(err)) await refresh();
      if (isDayFull(err)) reloadSeats();
      setSendError(err);
      inFlight.current = false;
      setSending(false);
    }
  }

  const label = (text) => <Text style={{ ...FONT.heavy, fontSize: 16, color: c.ink, marginTop: 4 }}>{text}</Text>;
  const field = (ref, Icon, value, set, placeholder, bad, extra) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: H.btn, paddingHorizontal: 14, borderRadius: RADIUS.btn, borderWidth: 1.5, borderColor: bad ? c.accent : c.line, backgroundColor: c.bg }}>
      <Icon color={c.muted2} size={18} />
      <TextInput ref={ref} value={value} onChangeText={set} placeholder={placeholder} accessibilityLabel={placeholder} placeholderTextColor={c.muted} style={{ flex: 1, ...FONT.ui, fontSize: 15, color: c.ink }} {...extra} />
    </View>
  );
  const dayLabel = (d, i) => (i === 0 ? t("booking.today") : i === 1 ? t("booking.tomorrow") : weekdayShort(d.date, lang));
  const step = (limit, delta, labelKey, Icon) => (
    <View style={{ opacity: limit ? 0.4 : 1 }}>
      <IconButton label={t(labelKey)} onPress={() => !limit && setGuests(guests + delta)}>
        <Icon color={c.ink} size={18} />
      </IconButton>
    </View>
  );

  // вход по коду: поля брони остаются в состоянии этого экрана и вернутся после входа
  if (askLogin && needLogin) {
    return (
      <Screen title={t("booking.title")}>
        <LoginForm why="book" note={t("booking.loginWhy")} />
        <Pressable onPress={() => setAskLogin(false)} accessibilityRole="button" style={{ alignItems: "center", padding: 12 }}>
          <Text style={{ ...FONT.bold, color: c.muted }}>{t("common.back")}</Text>
        </Pressable>
      </Screen>
    );
  }

  return (
    <Screen title={t("booking.title")}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center", padding: 10, borderRadius: RADIUS.btn, borderWidth: 1, borderColor: c.line, backgroundColor: c.bg }}>
        <Image source={exp.image} style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
        <View style={{ flex: 1 }}>
          <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{exp.title}</Text>
          <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{`${fmtDuration(durationMinutes(exp.duration))} · ${exp.place}`}</Text>
          {exp.agencyName ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
              <Text style={{ flexShrink: 1, ...FONT.ui, fontSize: 13, color: c.muted }}>{`${t("detail.organizer")}: ${exp.agencyName}`}</Text>
              {raw.agencyVerified && <BadgeCheck size={14} color={c.success} accessibilityLabel={t("label.verified")} />}
            </View>
          ) : null}
        </View>
      </View>

      {label(t("booking.when"))}
      <DateRow dates={dates} value={date} onChange={setDate} dayLabel={dayLabel} noteOf={(key) => dayNote(seatsOn(seats, key, times), wanted, settings)} />
      {leftText ? <Text style={{ ...FONT.heavy, fontSize: 13, color: left > 0 ? c.muted : c.accentDark }}>{leftText}</Text> : null}

      {times.length > 1 && label(t("booking.startTime"))}
      {times.length > 1 && <TimeRow times={times} value={startTime} onChange={setStartTime} full={(x) => seatsAt(seats, date, x) <= 0} />}

      {label(t("booking.guests"))}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: RADIUS.btn, backgroundColor: c.bg2 }}>
        <Users color={c.ink} size={16} />
        <View style={{ flex: 1, overflow: "hidden" }}>
          <Ticker value={plural("pl.guests", guests)} style={{ ...FONT.ui, fontSize: 16, color: c.ink }} />
        </View>
        {step(guests <= 1, -1, "booking.fewer", Minus)}
        {step(guests >= most, 1, "booking.more", Plus)}
      </View>

      {label(t("booking.contacts"))}
      {field(nameRef, User, name, setName, t("booking.name"), tried && !nameOk, { autoComplete: "name", textContentType: "name", maxLength: 80 })}
      {/* маска только у номера с +996; чужой код страны, @telegram и почта остаются как набрано */}
      {field(contactRef, Phone, contact, (v) => setContact(typeContact(v)), t("booking.contact"), tried && !contactOk, { autoComplete: "tel", textContentType: "telephoneNumber", autoCapitalize: "none", maxLength: 120 })}
      <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 19, color: c.muted }}>{t("booking.note")}</Text>

      <View style={{ gap: 8, padding: 14, borderRadius: RADIUS.btn, backgroundColor: c.bg2 }}>
        {total != null && (
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 16, overflow: "hidden" }}>
            <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{`${money(exp.price)} × ${plural("pl.guests", guests)}`}</Text>
            <Ticker value={money(total)} style={{ ...FONT.heavy, fontSize: 17, color: c.ink }} />
          </View>
        )}
        {payRows({ total, fee: paymentsOn && total > 0 ? bookingFee(total) : null, date, startTime, freeCancel: raw.freeCancel }, settings).map(([k, v]) => (
          <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", gap: 16 }}>
            <Text style={{ flexShrink: 1, ...FONT.ui, fontSize: 13, lineHeight: 18, color: c.muted }}>{k}</Text>
            <Text style={{ flexShrink: 1, ...FONT.bold, fontSize: 13, lineHeight: 18, color: c.ink, textAlign: "right" }}>{v}</Text>
          </View>
        ))}
      </View>

      <Reveal show={Boolean(sendError)}><FormError>{bookingErrorText(sendError, raw, { t, fmtDate, fmtDuration }) || t("booking.error")}</FormError></Reveal>
      <Reveal show={!canSubmit}>
        <Text accessibilityRole={tried ? "alert" : undefined} style={{ ...FONT.heavy, fontSize: 13, color: tried ? c.accentDark : c.muted }}>{t(tried && nameOk ? "booking.contactHint" : "booking.fillHint")}</Text>
      </Reveal>

      <Slide style={{ gap: 8 }}>
        {needLogin && <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t("booking.loginWhy")}</Text>}
        <Button
          disabled={sending || left <= 0}
          onPress={submit}
          title={sending ? t("booking.sending") : needLogin ? t("booking.loginFirst") : total == null ? t("booking.submitRequest") : t("booking.submit", { total: money(total) })}
        />
      </Slide>
    </Screen>
  );
}
