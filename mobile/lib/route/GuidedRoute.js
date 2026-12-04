import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { router } from "expo-router";
import { Image } from "expo-image";
import { Check, Clock, Compass, MapPin, MessageCircle, Navigation, Route as RouteIcon, UserRound } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useAuth } from "../../../src/auth-context";
import { fetchTrip } from "../../../src/booking/booking-api";
import { bookableInRoute, dayKey, nowIndex, splitTrips, tourMinutes, TZ } from "../../../src/guided-route";
import { useStore } from "../store";
import { Button, PressScale } from "../ui";
import { MiniMap } from "../map/MiniMap";
import { FONT, RADIUS, useColors } from "../theme";
import { enter, enterRow, fadeIn } from "../motion";

// гид и время встречи приходят из базы после подтверждения; нет сети — карточка просто без них
function useTrip(booking) {
  const { user } = useAuth();
  const [trip, setTrip] = useState(null);
  const id = user && booking?.id;
  useEffect(() => {
    if (!id) return undefined;
    let off = false;
    fetchTrip(id).then((d) => !off && setTrip(d)).catch(() => {});
    return () => {
      off = true;
    };
  }, [id, booking?.status]);
  return id ? trip : null;
}

// chat: "1" подхватит экран билета и сразу покажет чат
const openTicket = (code, chat) => router.push({ pathname: "/ticket/[code]", params: chat ? { code, chat: "1" } : { code } });

function Card({ children, style }) {
  const c = useColors();
  return <View style={[{ padding: 16, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }, style]}>{children}</View>;
}

function NextTrip({ booking }) {
  const { t, loc, locale, fmtDate, fmtDuration } = useSettings();
  const c = useColors();
  const trip = useTrip(booking);
  const exp = loc(booking.exp);
  const status = trip?.status || booking.status || "pending";
  const meetAt = trip?.meet_at || booking.meetAt;
  const guide = trip?.guide;
  const plan = exp.itinerary || [];
  const now = new Date();
  const today = booking.date === dayKey(now);
  const tomorrow = booking.date === dayKey(new Date(now.getTime() + 86400000));
  const when = meetAt
    ? new Intl.DateTimeFormat(locale, { timeZone: TZ, weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(meetAt))
    : fmtDate(booking.date);
  const soon = today ? t("booking.today") : tomorrow ? t("booking.tomorrow") : null;
  const current = today ? nowIndex(plan) : -1;
  const mins = tourMinutes(exp, plan);
  const hasPoint = exp.lat != null && exp.lng != null;
  const ok = status === "confirmed";

  const stat = (Icon, value, label) => (
    <View style={{ flex: 1, alignItems: "center", gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Icon color={c.accent} size={16} />
        <Text style={{ fontFamily: FONT.heavy, fontSize: 15, color: c.ink }}>{value}</Text>
      </View>
      <Text style={{ fontFamily: FONT.bold, fontSize: 11, letterSpacing: 0.44, textTransform: "uppercase", color: c.muted }}>{label}</Text>
    </View>
  );

  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 12 }}>
      {(mins > 0 || plan.length > 0) && (
        <Animated.View entering={enterRow(0)} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 6, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
          {mins > 0 && stat(Clock, fmtDuration(mins), t("route.time"))}
          {mins > 0 && plan.length > 0 && <View style={{ width: 1, alignSelf: "stretch", marginVertical: 2, backgroundColor: c.line }} />}
          {plan.length > 0 && stat(RouteIcon, plan.length, t("route.points"))}
        </Animated.View>
      )}

      <Animated.View entering={enterRow(1)}>
        <Card style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {ok ? <Check color={c.success} size={16} /> : <Clock color={c.muted} size={16} />}
            <Text style={{ fontFamily: FONT.bold, fontSize: 13, color: ok ? c.success : c.muted }}>
              {ok ? `${t("ticket.confirmed")}${soon ? ` · ${soon}` : ""}` : t("ticket.pending")}
            </Text>
          </View>
          <Text style={{ fontFamily: FONT.display, fontSize: 20, lineHeight: 25, color: c.ink }}>{exp.title}</Text>
          <Text style={{ fontFamily: FONT.bold, fontSize: 13, color: c.ink }}>{when}</Text>
          {exp.meeting ? <Text style={{ fontFamily: FONT.ui, fontSize: 13, color: c.muted }}>{exp.meeting}</Text> : null}

          {guide && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 6 }}>
              {guide.photo_url ? (
                <Image source={guide.photo_url} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.bg2 }} contentFit="cover" />
              ) : (
                <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.bg2, alignItems: "center", justifyContent: "center" }}>
                  <UserRound color={c.muted} size={24} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: FONT.heavy, fontSize: 15, color: c.ink }}>{guide.name}</Text>
                {guide.langs?.length > 0 && <Text style={{ fontFamily: FONT.ui, fontSize: 13, color: c.muted }}>{guide.langs.join(", ")}</Text>}
              </View>
            </View>
          )}

          <View style={{ gap: 8, marginTop: 8 }}>
            {hasPoint && (
              <Button
                title={t("gr.toMeeting")}
                icon={<Navigation color={c.onDark} size={18} />}
                onPress={() => router.navigate({ pathname: "/map", params: { to: `${exp.lat},${exp.lng}`, label: exp.title } })}
              />
            )}
            <Button secondary title={t("gr.chat")} icon={<MessageCircle color={c.ink} size={18} />} onPress={() => openTicket(booking.code, true)} />
          </View>
        </Card>
      </Animated.View>

      {plan.length > 0 && (
        <Animated.View entering={enterRow(2)}>
          <Card>
            <Text style={{ fontFamily: FONT.bold, fontSize: 15, color: c.ink, marginBottom: 8 }}>{t("trip.plan")}</Text>
            {plan.map((p, i) => {
              const past = current >= 0 && i < current;
              const isNow = i === current;
              const tone = isNow ? c.accentDark : past ? c.muted : c.ink;
              return (
                <View key={i} style={{ flexDirection: "row", gap: 10, minHeight: 34 }}>
                  <Text style={{ width: 52, fontFamily: FONT.heavy, fontSize: 13, color: tone }}>{p.time}</Text>
                  <View style={{ width: 14, alignItems: "center" }}>
                    {/* «сейчас» — точка с ореолом */}
                    <View style={{ width: 8, height: 8, marginTop: 5, borderRadius: 4, backgroundColor: past ? c.line : c.accent, ...(isNow ? { borderWidth: 4, borderColor: c.accentGlow, width: 16, height: 16, borderRadius: 8, marginTop: 1 } : null) }} />
                    {i < plan.length - 1 && <View style={{ flex: 1, width: 2, marginTop: 2, backgroundColor: c.line }} />}
                  </View>
                  <Text style={{ flex: 1, fontFamily: isNow ? FONT.heavy : FONT.ui, fontSize: 13, lineHeight: 18, color: tone, paddingBottom: 12 }}>{p.title}</Text>
                </View>
              );
            })}
          </Card>
        </Animated.View>
      )}

      {hasPoint && (
        <Animated.View entering={enterRow(3)}>
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 }}>
              <MapPin color={c.accent} size={16} />
              <Text style={{ fontFamily: FONT.bold, fontSize: 15, color: c.ink }}>{t("detail.meeting")}</Text>
            </View>
            <MiniMap lat={exp.lat} lng={exp.lng} label={exp.place} />
          </Card>
        </Animated.View>
      )}
    </View>
  );
}

function Row({ i, onPress, exp, meta, children }) {
  const c = useColors();
  return (
    <Animated.View entering={enterRow(i)}>
      <PressScale accessibilityRole="button" onPress={onPress} style={{ flexDirection: "row", gap: 12, padding: 12, marginBottom: 10, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
        <Image source={exp.image} style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
        <View style={{ flex: 1, minWidth: 0, justifyContent: "center", gap: 2 }}>
          <Text style={{ fontFamily: FONT.heavy, fontSize: 15, lineHeight: 19, color: c.ink }}>{exp.title}</Text>
          <Text style={{ fontFamily: FONT.ui, fontSize: 12, color: c.muted }}>{meta}</Text>
          {children}
        </View>
      </PressScale>
    </Animated.View>
  );
}

// вкладка «Маршрут», режим «с гидом» (src/views/GuidedRouteView.jsx)
export function GuidedRoute() {
  const { t, loc, fmtDate } = useSettings();
  const { bookings, routeItems } = useStore();
  const c = useColors();
  const { next, rest, wanted } = splitTrips(bookings, routeItems);
  const toBook = bookableInRoute(bookings, routeItems).length;
  const goTours = () => router.navigate("/tours");

  if (!next && wanted.length === 0) {
    return (
      <View style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
        <Animated.View entering={enter()} style={{ alignItems: "center", paddingVertical: 36, paddingHorizontal: 20, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
          <Animated.View entering={fadeIn(280).delay(100)}>
            <Compass color={c.accent} size={40} />
          </Animated.View>
          <Text style={{ fontFamily: FONT.heavy, fontSize: 17, color: c.ink, marginTop: 12, marginBottom: 6 }}>{t("gr.emptyTitle")}</Text>
          <Text style={{ fontFamily: FONT.ui, fontSize: 13, lineHeight: 19, color: c.muted, textAlign: "center", marginBottom: 16 }}>{t("gr.emptyText")}</Text>
          <View style={{ alignSelf: "stretch" }}>
            <Button title={t("route.goTours")} onPress={goTours} />
          </View>
        </Animated.View>
      </View>
    );
  }

  return (
    <>
      {next && <NextTrip booking={next} />}
      {(rest.length > 0 || wanted.length > 0) && (
        <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <Text style={{ fontFamily: FONT.bold, fontSize: 17, color: c.ink }}>{t("gr.more")}</Text>
            <PressScale onPress={goTours} style={{ minHeight: 44, paddingHorizontal: 4, justifyContent: "center" }}>
              <Text style={{ fontFamily: FONT.heavy, fontSize: 13, color: c.accentDark }}>{t("route.goTours")}</Text>
            </PressScale>
          </View>
          {rest.map((b, i) => {
            const status = b.status || "pending";
            const done = status === "confirmed" || status === "done";
            const closed = ["declined", "cancelled", "expired"].includes(status);
            return (
              <Row key={b.code} i={i} exp={loc(b.exp)} meta={fmtDate(b.date)} onPress={() => openTicket(b.code)}>
                <Text style={{ fontFamily: FONT.heavy, fontSize: 12, color: done ? c.success : closed ? c.muted : c.accentDark }}>{t(`trip.status.${status}`)}</Text>
              </Row>
            );
          })}
          {wanted.map((raw, i) => (
            <Row key={raw.id} i={rest.length + i} exp={loc(raw)} meta={t("gr.notBooked")} onPress={() => router.push(`/book/${encodeURIComponent(raw.id)}`)}>
              <Text style={{ fontFamily: FONT.heavy, fontSize: 12, color: c.accentDark }}>{t("detail.pickDate")}</Text>
            </Row>
          ))}
          {toBook > 1 && (
            <View style={{ marginTop: 4, marginBottom: 12 }}>
              <Button title={t("ba.open", { n: toBook })} onPress={() => router.push("/book-all")} />
            </View>
          )}
        </View>
      )}
    </>
  );
}
