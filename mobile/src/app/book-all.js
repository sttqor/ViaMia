import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Check, Minus, Phone, Plus, User, Users } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useContent } from "../../../src/content-context";
import { useAuth } from "../../../src/auth-context";
import { makeCode, upcomingDates } from "../../../src/data";
import { weekdayShort } from "../../../src/i18n";
import { startTimes } from "../../../src/start-times";
import { readContact, typeContact } from "../../../src/contact";
import { paymentsOn, submitBookingRequest } from "../../../src/api";
import { bookingErrorText, guestsMax, isStaleTour } from "../../../src/booking/booking-request";
import { track } from "../../../src/track";
import { bookableInRoute } from "../../../src/guided-route";
import { useStore } from "../../lib/store";
import { Screen } from "../../lib/Screen";
import { LoginForm } from "../../lib/LoginForm";
import { Button, IconButton, Ticker } from "../../lib/ui";
import { FormError, Reveal, Slide } from "../../lib/booking/parts";
import { DateRow, TimeRow } from "../../lib/booking/DateRow";
import { FONT, H, RADIUS, cardBox, useColors } from "../../lib/theme";

// бронь всего маршрута разом — как src/views/BookAll.jsx: каждый тур — своя заявка своему агентству,
// общие только число гостей и контакт; платят за каждый тур отдельно, в его билете
export default function BookAllScreen() {
  const { t, loc, money, plural, fmtDate, fmtDuration, lang } = useSettings();
  const { enabled: authOn, user } = useAuth();
  const { account, bookings, cityRoute, setBookings, rememberContact } = useStore();
  const c = useColors();
  // снимок при открытии: отправленные туры не пропадают с экрана
  const [opened] = useState(() => bookableInRoute(bookings, cityRoute));
  const { byId, refresh } = useContent();
  const items = opened.map((x) => byId(x.id) || x); // цены — свежие
  const dates = useMemo(() => upcomingDates(), []);
  const first = dates[1]?.key || dates[0].key;
  const [picked, setPicked] = useState(() => new Set(items.map((x) => x.id)));
  const [dateOf, setDateOf] = useState(() => Object.fromEntries(items.map((x) => [x.id, first])));
  const [timeOf, setTimeOf] = useState(() => Object.fromEntries(items.map((x) => [x.id, startTimes(x)[0] || null])));
  const [wanted, setGuests] = useState(2);
  const [nameRaw, setName] = useState(null);
  const [contactRaw, setContact] = useState(null);
  const name = nameRaw ?? account?.name ?? "";
  const contact = contactRaw ?? account?.contact ?? "";
  const [codes] = useState(() => Object.fromEntries(items.map((x) => [x.id, makeCode()])));
  const [sent, setSent] = useState(() => new Set());
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  useEffect(() => opened.forEach((x) => track("booking_start", x.id)), [opened]);
  const [failed, setFailed] = useState([]); // [{ id, err }] — текст при показе, по свежим турам
  const [tried, setTried] = useState(false);
  const [askLogin, setAskLogin] = useState(false);
  const nameRef = useRef(null);
  const contactRef = useRef(null);

  const chosen = items.filter((x) => picked.has(x.id) && !sent.has(x.id));
  // гости общие — помещаться должны в каждый выбранный тур; отправленные считаем тоже, иначе число скакнуло бы перед повтором
  const most = guestsMax(items.filter((x) => picked.has(x.id)));
  const guests = Math.min(wanted, most);
  const known = chosen.filter((x) => x.price != null);
  const total = known.reduce((s, x) => s + x.price * guests, 0);
  const nameOk = name.trim().length >= 2;
  const contactOk = readContact(contact) !== null;
  const canSubmit = nameOk && contactOk && chosen.length > 0;
  const needLogin = authOn && !user;
  const allSame = new Set(Object.values(dateOf)).size === 1 ? Object.values(dateOf)[0] : null;
  const dayLabel = (d, i) => (i === 0 ? t("booking.today") : i === 1 ? t("booking.tomorrow") : weekdayShort(d.date, lang));
  const toggle = (id) => setPicked((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  async function submit() {
    if (sending || inFlight.current) return;
    if (!canSubmit) {
      setTried(true);
      if (!nameOk) nameRef.current?.focus();
      else if (!contactOk) contactRef.current?.focus();
      return;
    }
    if (needLogin) return setAskLogin(true);
    inFlight.current = true;
    setSending(true);
    setFailed([]);
    const fails = [];
    for (const raw of chosen) {
      const entry = {
        exp: raw, date: dateOf[raw.id], startTime: timeOf[raw.id], guests, total: raw.price == null ? null : raw.price * guests,
        name: name.trim(), contact: readContact(contact), status: "pending", createdAt: new Date().toISOString(), code: codes[raw.id],
      };
      try {
        const { synced, id } = await submitBookingRequest(entry, lang);
        setBookings((b) => [{ ...entry, synced, id }, ...b.filter((x) => x.code !== entry.code)]);
        setSent((s) => new Set(s).add(raw.id));
      } catch (err) {
        console.warn("Заявка не отправилась", raw.id, err);
        fails.push({ id: raw.id, err });
      }
    }
    if (fails.some((x) => isStaleTour(x.err))) await refresh();
    inFlight.current = false;
    setSending(false);
    if (fails.length === 0) {
      rememberContact({ name: name.trim(), contact: readContact(contact) });
      router.dismissAll();
      router.navigate("/profile");
      return;
    }
    setFailed(fails);
  }

  const failedText = () => {
    const tours = failed.map((x) => items.find((i) => i.id === x.id));
    const why = failed.map((x, i) => bookingErrorText(x.err, tours[i], { t, fmtDate, fmtDuration })).filter(Boolean);
    return [t("ba.failed", { list: tours.map((x) => loc(x).title).join(", ") }), ...new Set(why)].join(" ");
  };

  if (askLogin && needLogin) {
    return (
      <Screen title={t("ba.title")}>
        <LoginForm why="book" note={t("booking.loginWhy")} />
        <Pressable onPress={() => setAskLogin(false)} accessibilityRole="button" style={{ alignItems: "center", padding: 12 }}>
          <Text style={{ ...FONT.bold, color: c.muted }}>{t("common.back")}</Text>
        </Pressable>
      </Screen>
    );
  }

  const label = (text) => <Text style={{ ...FONT.heavy, fontSize: 16, color: c.ink, marginTop: 4 }}>{text}</Text>;
  const field = (ref, Icon, value, set, placeholder, bad, extra) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: H.btn, paddingHorizontal: 14, borderRadius: RADIUS.btn, borderWidth: 1.5, borderColor: bad ? c.accent : c.line, backgroundColor: c.bg }}>
      <Icon color={c.muted2} size={18} />
      <TextInput ref={ref} value={value} onChangeText={set} placeholder={placeholder} accessibilityLabel={placeholder} placeholderTextColor={c.muted} style={{ flex: 1, ...FONT.ui, fontSize: 15, color: c.ink }} {...extra} />
    </View>
  );
  const step = (limit, delta, labelKey, Icon) => (
    <View style={{ opacity: limit ? 0.4 : 1 }}>
      <IconButton label={t(labelKey)} onPress={() => !limit && setGuests(guests + delta)}>
        <Icon color={c.ink} size={18} />
      </IconButton>
    </View>
  );

  return (
    <Screen title={t("ba.title")}>
      {label(t("ba.whenAll"))}
      <DateRow dates={dates} value={allSame} onChange={(key) => setDateOf((d) => Object.fromEntries(Object.keys(d).map((id) => [id, key])))} dayLabel={dayLabel} />

      {label(t("booking.guests"))}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: RADIUS.btn, backgroundColor: c.bg2 }}>
        <Users color={c.ink} size={16} />
        <View style={{ flex: 1, overflow: "hidden" }}>
          <Ticker value={plural("pl.guests", guests)} style={{ ...FONT.bold, fontSize: 15, color: c.ink }} />
        </View>
        {step(guests <= 1, -1, "booking.fewer", Minus)}
        {step(guests >= most, 1, "booking.more", Plus)}
      </View>

      {label(t("ba.tours"))}
      {items.map((raw) => {
        const exp = loc(raw);
        const on = picked.has(raw.id);
        const done = sent.has(raw.id);
        return (
          <View key={raw.id} style={{ gap: 10, padding: 10, ...cardBox(c), opacity: on ? 1 : 0.6 }}>
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <Image source={exp.image} style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{exp.title}</Text>
                <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>
                  {`${exp.agencyName ? `${exp.agencyName} · ` : ""}${raw.price == null ? t("price.request") : `${money(raw.price)} × ${guests}`}`}
                </Text>
              </View>
              {done ? (
                <Text style={{ ...FONT.heavy, fontSize: 11, color: c.success }}>{t("ba.sent")}</Text>
              ) : (
                <Pressable
                  onPress={() => toggle(raw.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={t("ba.include", { title: exp.title })}
                  style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accent : c.card }}
                >
                  {on && <Check color={c.onDark} size={16} />}
                </Pressable>
              )}
            </View>
            {on && !done && <DateRow dates={dates} value={dateOf[raw.id]} onChange={(key) => setDateOf((d) => ({ ...d, [raw.id]: key }))} dayLabel={dayLabel} />}
            {on && !done && startTimes(raw).length > 1 && <TimeRow times={startTimes(raw)} value={timeOf[raw.id]} onChange={(x) => setTimeOf((m) => ({ ...m, [raw.id]: x }))} />}
          </View>
        );
      })}

      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ ...FONT.ui, color: c.muted }}>{t("ba.total")}</Text>
        <View style={{ alignItems: "flex-end", overflow: "hidden" }}>
          <Ticker value={money(total)} style={{ ...FONT.heavy, fontSize: 17, color: c.ink }} />
          {known.length < chosen.length && <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{t("ba.plusRequest")}</Text>}
        </View>
      </View>

      {label(t("booking.contacts"))}
      {field(nameRef, User, name, setName, t("booking.name"), tried && !nameOk, { autoComplete: "name", textContentType: "name", maxLength: 80 })}
      {field(contactRef, Phone, contact, (v) => setContact(typeContact(v)), t("booking.contact"), tried && !contactOk, { autoComplete: "tel", textContentType: "telephoneNumber", autoCapitalize: "none", maxLength: 120 })}
      <Text style={{ ...FONT.ui, fontSize: 13, lineHeight: 19, color: c.muted }}>{t(paymentsOn ? "ba.notePay" : "ba.note")}</Text>

      <Reveal show={failed.length > 0}><FormError>{failedText()}</FormError></Reveal>
      <Reveal show={!canSubmit}>
        <Text accessibilityRole={tried ? "alert" : undefined} style={{ ...(tried ? FONT.bold : FONT.ui), fontSize: 13, color: tried ? c.accentDark : c.muted }}>
          {chosen.length === 0 ? t("ba.pickOne") : t(tried && nameOk ? "booking.contactHint" : "booking.fillHint")}
        </Text>
      </Reveal>

      <Slide style={{ gap: 8 }}>
        {needLogin && <Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t("booking.loginWhy")}</Text>}
        <Button disabled={sending} onPress={submit} title={sending ? t("booking.sending") : needLogin ? t("booking.loginFirst") : t("ba.submit", { n: chosen.length })} />
      </Slide>
    </Screen>
  );
}
