import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Clock, MessageCircle, Navigation, Phone, Send, UserRound } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useAuth } from "../../../src/auth-context";
import { fetchTrip } from "../../../src/booking/booking-api";
import { BookingChat } from "../BookingChat";
import { MiniMap } from "../map/MiniMap";
import { Button } from "../ui";
import { enter } from "../motion";
import { FONT, RADIUS, useColors } from "../theme";

const TZ = "Asia/Bishkek";
const digits = (p) => (p || "").replace(/[^\d+]/g, "");
const tgLink = (tg) => {
  const v = (tg || "").trim().replace(/^(?:https?:\/\/)?t\.me\//i, "").replace(/^@/, "").replace(/\/+$/, "");
  return /^[A-Za-z0-9_]{5,32}$/.test(v) ? `https://t.me/${v}` : null; // только имя пользователя Telegram
};

// «Поездка» внутри билета — как src/booking/TripBlock.jsx: встреча, гид, программа, связь, чат.
// onChatY(y) — где начинается карточка чата (билет по chat=1 прокручивает к ней)
export function TripBlock({ booking, onChatY }) {
  const { t, loc, locale } = useSettings();
  const { user } = useAuth();
  const c = useColors();
  const [trip, setTrip] = useState(null);
  const raw = booking.exp;
  const exp = loc(raw);
  const canChat = Boolean(user && booking.id);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!canChat) return;
    let off = false;
    let retry = null;
    fetchTrip(booking.id)
      .then((d) => !off && setTrip(d))
      // нет сети — гид и программа подтянутся со следующей попытки (до 3 раз)
      .catch(() => {
        if (!off && attempt < 3) retry = setTimeout(() => setAttempt((n) => n + 1), 5000);
      });
    return () => {
      off = true;
      clearTimeout(retry);
    };
  }, [booking.id, canChat, booking.status, attempt]);

  const status = trip?.status || booking.status;
  const meetAt = trip?.meet_at || booking.meetAt;
  const note = trip?.note || booking.note;
  const guide = trip?.guide;
  const agency = trip?.agency;
  const plan = raw.itinerary || [];
  const meetLabel = meetAt
    ? new Intl.DateTimeFormat(locale, { timeZone: TZ, weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(meetAt))
    : null;
  const phone = guide?.phone || agency?.phone;
  const tg = tgLink(agency?.telegram);
  const closed = ["declined", "cancelled", "expired"].includes(status);

  const card = { padding: 16, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, gap: 6 };
  const h = { fontFamily: FONT.heavy, fontSize: 16, color: c.ink };
  const pill = (Icon, text, url) => (
    <Pressable key={text} onPress={() => Linking.openURL(url)} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 14, borderRadius: RADIUS.chip, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
      <Icon color={c.ink} size={14} />
      <Text style={{ fontFamily: FONT.bold, color: c.ink }}>{text}</Text>
    </Pressable>
  );

  return (
    <Animated.View entering={enter()} style={{ gap: 12 }}>
      {status === "confirmed" && meetLabel ? (
        <View style={card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Clock size={16} color={c.accent} />
            <Text style={h}>{t("trip.meet")}</Text>
          </View>
          <Text style={{ fontFamily: FONT.display, fontStyle: "italic", fontSize: 15, color: c.accentDark }}>{t("trip.akjol")}</Text>
          <Text style={{ fontFamily: FONT.heavy, fontSize: 18, color: c.ink }}>{meetLabel}</Text>
          {exp.meeting ? <Text style={{ fontFamily: FONT.ui, fontSize: 14, color: c.muted }}>{exp.meeting}</Text> : null}
          {raw.lat != null && raw.lng != null ? (
            <View style={{ gap: 8, marginTop: 8 }}>
              <MiniMap lat={raw.lat} lng={raw.lng} label={exp.meeting || exp.title} />
              {/* карта читает to и label (отдельная задача карты) */}
              <Button
                secondary
                icon={<Navigation size={16} color={c.ink} />}
                title={t("trip.howToGet")}
                onPress={() => router.navigate({ pathname: "/map", params: { to: `${raw.lat},${raw.lng}`, label: exp.title } })}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {guide ? (
        <View style={card}>
          <Text style={h}>{t("trip.guide")}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 }}>
            {guide.photo_url ? (
              <Image source={guide.photo_url} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.bg2 }} contentFit="cover" />
            ) : (
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.bg2, alignItems: "center", justifyContent: "center" }}><UserRound color={c.accentDark} size={24} /></View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONT.heavy, fontSize: 15, color: c.ink }}>{guide.name}</Text>
              {guide.langs?.length > 0 && <Text style={{ fontFamily: FONT.ui, fontSize: 14, color: c.muted }}>{guide.langs.join(", ")}</Text>}
            </View>
          </View>
        </View>
      ) : null}

      {note && status === "confirmed" ? (
        <View style={card}>
          <Text style={h}>{t("trip.note")}</Text>
          <Text style={{ fontFamily: FONT.ui, fontSize: 14, lineHeight: 21, color: c.inkSoft }}>{note}</Text>
        </View>
      ) : null}

      {plan.length > 0 ? (
        <View style={card}>
          <Text style={[h, { marginBottom: 4 }]}>{t("trip.plan")}</Text>
          {plan.map((p, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 10 }}>
              <Text style={{ width: 52, fontFamily: FONT.heavy, fontSize: 14, color: c.ink, paddingTop: 1 }}>{p.time}</Text>
              {/* вертикальная линия с точками (.bk-plan-dot) */}
              <View style={{ width: 14, minHeight: 34 }}>
                <View style={{ position: "absolute", left: 3, top: 5, width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent }} />
                {i < plan.length - 1 && <View style={{ position: "absolute", left: 6, top: 15, bottom: 0, width: 2, backgroundColor: c.line }} />}
              </View>
              <Text style={{ flex: 1, fontFamily: FONT.ui, fontSize: 14, lineHeight: 20, color: c.ink, paddingBottom: 12 }}>{p.title}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {phone || tg ? (
        <View style={card}>
          <Text style={[h, { marginBottom: 4 }]}>{t("trip.contact", { name: agency?.name || "" })}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {phone && pill(MessageCircle, "WhatsApp", `https://wa.me/${digits(phone).replace("+", "")}`)}
            {tg && pill(Send, "Telegram", tg)}
            {phone && pill(Phone, t("trip.call"), `tel:${digits(phone)}`)}
          </View>
        </View>
      ) : null}

      {canChat ? (
        <View style={card} onLayout={(e) => onChatY?.(e.nativeEvent.layout.y)}>
          <Text style={[h, { marginBottom: 4 }]}>{t("chat.title")}</Text>
          <BookingChat bookingId={booking.id} side="tourist" closed={closed} />
        </View>
      ) : booking.synced ? (
        <Text style={{ fontFamily: FONT.ui, fontSize: 12, color: c.muted, textAlign: "center", paddingHorizontal: 16 }}>{t("trip.loginForChat")}</Text>
      ) : null}
    </Animated.View>
  );
}
