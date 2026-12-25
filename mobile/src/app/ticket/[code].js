import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, Text, View } from "react-native";
import { withDelay, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { Calendar, Check, Clock, CreditCard, MapPin, MessageCircle, Ticket, User, X } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { cancelBookingRequest, paymentsOn } from "../../../../src/api";
import { usePayment } from "../../../../src/usePayment";
import { useAuth } from "../../../../src/auth-context";
import { useUnread } from "../../../../src/booking/useUnread";
import { cancelLocal } from "../../../../src/account-merge";
import { useStore } from "../../../lib/store";
import { BackButton, Button, PressScale } from "../../../lib/ui";
import { OrnBand, Reveal, FormError } from "../../../lib/booking/parts";
import { TripBlock } from "../../../lib/booking/TripBlock";
import { fadeIn, spring } from "../../../lib/motion";
import { FONT, RADIUS, useColors } from "../../../lib/theme";
import { EnterView } from "../../../lib/Enter";

// билет въезжает пружиной: прозрачность 0→1, сдвиг 28→0, масштаб 0.96→1, задержка 0.1 с, 0.42 с
const ticketIn = () => {
  "worklet";
  const a = (v) => withDelay(100, withTiming(v, spring(420)));
  return { initialValues: { opacity: 0, transform: [{ translateY: 28 }, { scale: 0.96 }] }, animations: { opacity: a(1), transform: [{ translateY: a(0) }, { scale: a(1) }] } };
};
// галочка статуса: масштаб 0→1, пружина 0.3 с, задержка 0.35 с
const checkIn = () => {
  "worklet";
  return { initialValues: { transform: [{ scale: 0 }] }, animations: { transform: [{ scale: withDelay(350, withTiming(1, spring(300))) }] } };
};

const openPayPage = (url) => Linking.openURL(url);

// билет и «поездка» — как src/views/TicketView.jsx + src/booking/TripBlock.jsx
export default function TicketScreen() {
  const { code, paid } = useLocalSearchParams(); // paid=1|0 — вернулись со страницы оплаты (src/views/PayBackView.jsx)
  const { user } = useAuth();
  const { t, loc, money, paidText, plural, fmtDate } = useSettings();
  const { bookings, setBookings } = useStore();
  const c = useColors();
  const booking = bookings.find((b) => b.code === code);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(false);
  // платить можно после подтверждения агентством, если цена известна и бронь уже в базе
  const canPay = paymentsOn && booking?.status === "confirmed" && !booking.paidAt && booking.total > 0 && Boolean(booking.id);
  // вернулись после оплаты: отметки в базе ещё нет — второй раз платить не предлагаем
  const checking = canPay && paid === "1";
  // страница оплаты Freedom Pay — в браузере; вернулись в приложение — брони перечитаются сами (useAccountSync)
  const { feeText, paying, payError, pay } = usePayment(booking?.id, canPay, openPayPage, { app: true });

  // сколько новых сообщений от агентства (для кнопки чата)
  const unread = useUnread(user ? booking?.id : null);

  const page = (title, body) => (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <BackButton />
            <Text style={{ flex: 1, ...FONT.heavy, fontSize: 18, color: c.ink }}>{title}</Text>
          </View>
          {body}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );

  if (!booking) return page(t("common.nothing"), null);
  const exp = loc(booking.exp);
  const status = booking.status;

  async function doCancel() {
    setCancelling(true);
    setCancelError(false);
    try {
      if (booking.synced && !(await cancelBookingRequest(booking.code))) throw new Error("not cancellable"); // уже сгорела или отклонена
      setBookings((b) => cancelLocal(b, booking)); // как cancelBooking в src/App.jsx
      router.back();
    } catch (err) {
      console.warn("Отмена не прошла", err);
      setCancelError(true);
      setCancelling(false);
    }
  }

  const line = (Icon, text, extra) => (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Icon color={c.muted} size={15} style={{ marginTop: 2 }} />
      <Text style={{ flex: 1, ...FONT.ui, fontSize: 14, lineHeight: 20, color: c.muted }}>
        {text}
        {extra}
      </Text>
    </View>
  );
  const note = (text) => (
    <View style={{ padding: 16, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
      <Text style={{ ...FONT.ui, fontSize: 14, color: c.ink }}>{text}</Text>
    </View>
  );
  const ok = status === "confirmed" || status === "done";
  const closed = ["declined", "cancelled", "expired", "done"].includes(status);
  const dead = closed && status !== "done";
  const statusText = status === "confirmed" ? t("ticket.confirmed") : closed ? t(`ticket.${status}`) : t("ticket.pending");
  const statusColor = ok ? c.success : closed ? c.muted : c.accent;
  const StatusIcon = ok ? Check : closed ? X : Clock;
  const bold = { ...FONT.heavy, color: c.ink };

  return page(
    t("ticket.title"),
    <>
      <EnterView entering={ticketIn} style={{ borderRadius: RADIUS.card, backgroundColor: c.card, overflow: "hidden", borderWidth: 1, borderColor: c.line }}>
        <Image source={exp.image} style={{ height: 140, backgroundColor: c.bg2 }} contentFit="cover" />
        <OrnBand style={{ marginTop: 10, marginBottom: -4 }} />
        <View style={{ padding: 16, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
            {status === "confirmed" ? (
              <EnterView entering={checkIn}><StatusIcon color={statusColor} size={16} /></EnterView>
            ) : (
              <StatusIcon color={statusColor} size={16} />
            )}
            <Text style={{ flex: 1, ...FONT.heavy, color: statusColor }}>{statusText}</Text>
          </View>
          {status === "confirmed" && <Text style={{ ...FONT.display, fontStyle: "italic", fontSize: 15, color: c.accentDark, marginTop: 2, marginBottom: 6 }}>{t("trip.akjol")}</Text>}
          <Text style={{ ...FONT.heavy, fontSize: 18, lineHeight: 23, color: c.ink, marginBottom: 6 }}>{exp.title}</Text>
          <View style={{ gap: 6 }}>
            {line(Calendar, `${fmtDate(booking.date)}${booking.startTime && booking.status === "pending" ? `, ${booking.startTime}` : ""} · ${plural("pl.guests", booking.guests)}`)}
            {exp.meeting ? line(MapPin, exp.meeting) : null}
            {booking.name ? line(User, `${booking.name} · ${booking.contact}`) : null}
            {booking.paidAt ? line(CreditCard, `${t("ticket.paid")} `, <Text style={bold}>{paidText(booking.paidAmount, booking.paidCurrency)}</Text>) : null}
            {dead ? null : line(Ticket, `${t("ticket.payOnSite")} `, <Text style={bold}>{booking.total == null ? t("price.request") : money(booking.total)}</Text>)}
          </View>
        </View>
        {/* перфорация (.ticket-cut): пунктир и вырезы по краям цвета фона */}
        <View style={{ height: 22, justifyContent: "center" }}>
          <View style={{ marginHorizontal: 18, height: 2, overflow: "hidden" }}>
            <View style={{ height: 6, borderWidth: 2, borderStyle: "dashed", borderColor: c.line, borderRadius: 1 }} />
          </View>
          <View style={{ position: "absolute", left: -12, width: 22, height: 22, borderRadius: 11, backgroundColor: c.bg }} />
          <View style={{ position: "absolute", right: -12, width: 22, height: 22, borderRadius: 11, backgroundColor: c.bg }} />
        </View>
        <View style={{ paddingTop: 14, paddingHorizontal: 16, paddingBottom: 18, alignItems: "center" }}>
          {dead ? null : <Text style={{ ...FONT.ui, fontSize: 12, color: c.muted }}>{t("ticket.code")}</Text>}
          <View style={{ alignSelf: "stretch", marginTop: 6, padding: 12, borderRadius: 12, backgroundColor: c.indigo, alignItems: "center" }}>
            <Text style={{ ...FONT.heavy, fontSize: 18, letterSpacing: 3, color: c.onDark }}>{booking.code}</Text>
          </View>
        </View>
      </EnterView>

      {status === "declined" && booking.declineReason ? note(t("bell.reason", { reason: booking.declineReason })) : null}

      {checking ? note(t("ticket.payChecking")) : null}
      {dead && paid === "1" && !booking.paidAt ? note(t("ticket.payReturned")) : null}
      {dead && booking.paidAt ? <Text style={{ ...FONT.ui, fontSize: 12, lineHeight: 17, color: c.muted }}>{t("ticket.feeRefund")}</Text> : null}
      <Reveal show={canPay && paid === "0" && !payError}><FormError>{t("ticket.payFailed")}</FormError></Reveal>
      {canPay && !checking ? <Button disabled={paying} onPress={pay} icon={<CreditCard size={18} color={c.onDark} />} title={paying ? t("ticket.paying") : t("ticket.pay", { total: feeText })} /> : null}
      {canPay && !checking ? <Text style={{ ...FONT.ui, fontSize: 12, lineHeight: 17, color: c.muted }}>{`${t("ticket.feeHint")} ${t("ticket.feeRefund")}`}</Text> : null}
      <Reveal show={payError}><FormError>{t("ticket.payError")}</FormError></Reveal>

      <TripBlock booking={booking} />

      {user && booking.id ? (
        <Button
          title={unread > 0 ? `${t("chat.goChat")} · ${unread}` : t("chat.goChat")}
          icon={<MessageCircle size={18} color={c.onDark} />}
          onPress={() => router.push({ pathname: "/chat/[id]", params: { id: booking.id, code: booking.code, side: "tourist" } })}
        />
      ) : null}

      <Reveal show={cancelError}><FormError>{t("ticket.cancelError")}</FormError></Reveal>

      {booking.paidAt && status === "confirmed" ? <Text style={{ ...FONT.ui, fontSize: 12, color: c.muted }}>{t("ticket.paidCancel")}</Text> : null}
      {!booking.paidAt && !checking && ["pending", "confirmed"].includes(status) &&
        (confirmCancel ? (
          <EnterView key="confirm" entering={fadeIn(180)} style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}><Button secondary title={t("ticket.keep")} disabled={cancelling} onPress={() => setConfirmCancel(false)} /></View>
            <View style={{ flex: 1 }}><Button title={t("ticket.confirmCancel")} disabled={cancelling} onPress={doCancel} /></View>
          </EnterView>
        ) : (
          <EnterView key="ask" entering={fadeIn(150)}>
            <PressScale accessibilityRole="button" onPress={() => setConfirmCancel(true)} style={{ alignItems: "center", padding: 12 }}>
              <Text style={{ ...FONT.bold, color: c.muted }}>{t("ticket.cancel")}</Text>
            </PressScale>
          </EnterView>
        ))}
    </>
  );
}
