import { useEffect, useState } from "react";
import { Linking, RefreshControl, ScrollView, Text, View } from "react-native";
import { withDelay, withTiming } from "react-native-reanimated";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { Calendar, Check, Clock, CreditCard, MapPin, MessageCircle, Ticket, User, X } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { cancelBookingRequest, fetchMyBookings, paymentsOn } from "../../../../src/api";
import { usePayment } from "../../../../src/usePayment";
import { useAuth } from "../../../../src/auth-context";
import { useContent } from "../../../../src/content-context";
import { useTrip } from "../../../../src/booking/useTrip";
import { cancelLocal, mergeBookings } from "../../../../src/account-merge";
import { useStore } from "../../../lib/store";
import { Button, PressScale } from "../../../lib/ui";
import { ScreenHead } from "../../../lib/Screen";
import { OrnBand, Reveal, FormError } from "../../../lib/booking/parts";
import { TripBlock } from "../../../lib/booking/TripBlock";
import { fadeIn, spring } from "../../../lib/motion";
import { FONT, RADIUS, cardBox, useColors } from "../../../lib/theme";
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

const PAY_WAIT_MS = 2 * 60 * 1000; // дольше «проверяем» не держим; двойную оплату не даст сервер (pay-init)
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
  useEffect(() => {
    if (!checking) return undefined;
    const id = setTimeout(() => router.setParams({ paid: "" }), PAY_WAIT_MS);
    return () => clearTimeout(id);
  }, [checking]);
  // страница оплаты Freedom Pay — в браузере; вернулись в приложение — брони перечитаются сами (useAccountSync)
  const { feeText, paying, payError, pay } = usePayment(booking?.id, canPay, openPayPage, { app: true, waiting: checking });

  // вернулись из чата — экран снова на виду: поездка и число новых сообщений перечитываются
  const info = useTrip(booking, useIsFocused());
  const { unread } = info;
  const { byId } = useContent();
  const [pulling, setPulling] = useState(false);
  async function refresh() {
    setPulling(true);
    info.reload();
    try {
      const remote = await fetchMyBookings(user.id, byId);
      setBookings((b) => mergeBookings(b, remote));
    } catch (err) {
      console.warn("Бронь не обновилась", err); // человеку скажет «поездка»: сохранённое или «повторить»
    }
    setPulling(false);
  }

  // как Screen, но тянется вниз — обновить
  const page = (title, body) => (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: c.card }}>
      <ScreenHead title={title} />
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        refreshControl={user && booking ? <RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={c.accent} colors={[c.accent]} progressBackgroundColor={c.card} /> : undefined}
      >
        {body}
      </ScrollView>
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
      <Icon color={c.muted} size={14} style={{ marginTop: 2 }} />
      <Text style={{ flex: 1, ...FONT.ui, fontSize: 13, lineHeight: 18, color: c.muted }}>
        {text}
        {extra}
      </Text>
    </View>
  );
  const note = (text) => (
    <View style={{ padding: 16, ...cardBox(c) }}>
      <Text style={{ ...FONT.ui, fontSize: 13, color: c.ink }}>{text}</Text>
    </View>
  );
  const ok = status === "confirmed" || status === "done";
  const closed = ["declined", "cancelled", "expired", "done"].includes(status);
  const dead = closed && status !== "done";
  const statusText = status === "confirmed" ? t("ticket.confirmed") : closed ? t(`ticket.${status}`) : t("ticket.pending");
  const statusColor = ok ? c.success : c.accent;
  const StatusIcon = ok ? Check : closed ? X : Clock;
  const bold = { ...FONT.heavy, color: c.ink };

  return page(
    t("ticket.title"),
    <>
      <EnterView entering={ticketIn} style={{ borderRadius: RADIUS.card, backgroundColor: c.card, overflow: "hidden", boxShadow: c.dark ? "0 10px 30px rgba(0,0,0,0.45)" : "0 10px 30px rgba(30,38,56,0.12)" }}>
        <Image source={exp.image} style={{ height: 140, backgroundColor: c.bg2 }} contentFit="cover" />
        <OrnBand style={{ marginTop: 10, marginBottom: -4 }} />
        <View style={{ padding: 16, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
            {status === "confirmed" ? (
              <EnterView entering={checkIn}><StatusIcon color={statusColor} size={16} /></EnterView>
            ) : (
              <StatusIcon color={statusColor} size={16} />
            )}
            <Text style={{ flex: 1, ...FONT.heavy, fontSize: 16, color: statusColor }}>{statusText}</Text>
          </View>
          {status === "confirmed" && <Text style={{ ...FONT.ui, fontStyle: "italic", fontSize: 15, color: c.accentDark, marginBottom: 2 }}>{t("trip.akjol")}</Text>}
          <Text style={{ ...FONT.heavy, fontSize: 17, lineHeight: 21, color: c.ink, marginBottom: 6 }}>{exp.title}</Text>
          <View style={{ gap: 8 }}>
            {line(Calendar, `${fmtDate(booking.date)}${booking.startTime && booking.status === "pending" ? `, ${booking.startTime}` : ""} · ${plural("pl.guests", booking.guests)}`)}
            {exp.meeting ? line(MapPin, exp.meeting) : null}
            {booking.name ? line(User, `${booking.name} · ${booking.contact}`) : null}
            {booking.paidAt ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <CreditCard color={c.success} size={14} />
                <Text style={{ flex: 1, ...FONT.heavy, fontSize: 16, color: c.success }}>
                  {`${t("ticket.paid")} `}
                  <Text style={{ color: c.ink }}>{paidText(booking.paidAmount, booking.paidCurrency)}</Text>
                </Text>
              </View>
            ) : null}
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
          {dead ? null : <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{t("ticket.code")}</Text>}
          <View style={{ alignSelf: "stretch", marginTop: 6, padding: 12, borderRadius: 12, backgroundColor: c.indigoDark, alignItems: "center" }}>
            <Text style={{ ...FONT.heavy, fontSize: 17, letterSpacing: 3, color: c.onDark }}>{booking.code}</Text>
          </View>
        </View>
      </EnterView>

      {status === "declined" && booking.declineReason ? note(t("bell.reason", { reason: booking.declineReason })) : null}

      {checking ? note(t("ticket.payChecking")) : null}
      {dead && paid === "1" && !booking.paidAt ? note(t("ticket.payReturned")) : null}
      {dead && booking.paidAt ? <Text style={{ ...FONT.ui, fontSize: 11, lineHeight: 15, color: c.muted }}>{t("ticket.feeRefund")}</Text> : null}
      <Reveal show={canPay && paid === "0" && !payError}><FormError>{t("ticket.payFailed")}</FormError></Reveal>
      {canPay && !checking ? <Button disabled={paying} onPress={pay} icon={<CreditCard size={18} color={c.onDark} />} title={paying ? t("ticket.paying") : t("ticket.pay", { total: feeText })} /> : null}
      {canPay && !checking ? <Text style={{ ...FONT.ui, fontSize: 11, lineHeight: 15, color: c.muted }}>{`${t("ticket.feeHint")} ${t("ticket.feeRefund")}`}</Text> : null}
      <Reveal show={payError}><FormError>{t("ticket.payError")}</FormError></Reveal>

      {user && booking.id ? (
        <Button
          title={unread > 0 ? `${t("chat.goChat")} · ${unread}` : t("chat.goChat")}
          icon={<MessageCircle size={18} color={c.onDark} />}
          onPress={() => router.push({ pathname: "/chat/[id]", params: { id: booking.id, code: booking.code, side: "tourist" } })}
        />
      ) : null}

      <TripBlock booking={booking} info={info} />

      <Reveal show={cancelError}><FormError>{t("ticket.cancelError")}</FormError></Reveal>

      {booking.paidAt && status === "confirmed" ? <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{t("ticket.paidCancel")}</Text> : null}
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
