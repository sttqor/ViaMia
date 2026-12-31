import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useSettings } from "../../../src/settings-context";
import { useContent } from "../../../src/content-context";
import { useAuth } from "../../../src/auth-context";
import { fetchEvents, markEventsRead, pokeEvents, subscribeEvents } from "../../../src/booking/booking-api";
import { enterRow } from "../motion";
import { useStore } from "../store";
import { useRoles } from "../roles";
import { Button } from "../ui";
import { FONT, useColors } from "../theme";
import { FormError } from "./parts";
import { EnterView } from "../Enter";

// список событий по броням — как в EventsBell.jsx: живой (Supabase Realtime), открытие помечает прочитанным.
// onPick — позвать перед переходом (лист колокольчика закрывается)
export function EventsList({ onPick }) {
  const { t, loc, fmtDate } = useSettings();
  const { allTours } = useContent();
  const { user } = useAuth();
  const { bookings } = useStore();
  const { home } = useRoles();
  const c = useColors();
  const [events, setEvents] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!user) return;
    let off = false;
    const load = () =>
      fetchEvents()
        .then((d) => {
          if (off) return;
          setEvents(d);
          setFailed(false);
          if (d.some((e) => !e.read_at)) markEventsRead().catch(() => {}); // жирным видно только то, что пришло, пока смотрим
        })
        .catch(() => !off && setFailed(true));
    load();
    const unsub = subscribeEvents(`list-${user.id}`, load);
    return () => {
      off = true;
      unsub();
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- новый объект user при обновлении токена — не повод переподписываться

  const text = (e) => {
    const p = e.payload || {};
    const tour = loc(allTours.find((x) => x.title === p.tour))?.title || p.tour || ""; // в событии — русское название
    const date = p.date ? fmtDate(p.date) : "";
    if (e.kind === "message") return t("bell.message", { text: p.text || "" });
    if (e.kind === "declined") return t("bell.declined", { tour, date }) + (p.reason ? ` ${t("bell.reason", { reason: p.reason })}` : "");
    if (e.kind === "guide_message") return t("bell.guideMessage", { name: p.name || "", text: p.text || "" });
    if (e.kind === "assigned") return t("bell.assigned", { tour, date: p.time ? `${date}, ${p.time}` : date });
    return t(`bell.${e.kind}`, { tour, date });
  };
  const open = (bookingId) => {
    const b = bookings.find((x) => x.id === bookingId);
    onPick?.();
    if (home === "/guide") return router.push(`/guide/${bookingId}`);
    // брони нет в списке на телефоне — «мои поездки» в профиле
    if (b) router.push(`/ticket/${b.code}`);
    else router.navigate("/profile");
  };

  const hint = { ...FONT.ui, color: c.muted, textAlign: "center", paddingVertical: 24 };
  return (
    <View>
      {user && events === null && !failed && <Text style={hint}>{t("chat.loading")}</Text>}
      {events === null && failed && (
        <View style={{ gap: 12, paddingVertical: 12 }}>
          <FormError>{t("bell.error")}</FormError>
          <Button secondary title={t("status.retry")} onPress={pokeEvents} />
        </View>
      )}
      {events?.length === 0 && <Text style={hint}>{t("bell.empty")}</Text>}
      {events?.map((e, i) => (
        <EnterView key={e.id} entering={enterRow(i)}>
          <Pressable onPress={() => open(e.booking_id)} style={{ paddingVertical: 12, paddingHorizontal: 4, gap: 2, borderBottomWidth: 1, borderBottomColor: c.line }}>
            <Text style={{ ...(e.read_at ? FONT.ui : FONT.bold), fontSize: 13, lineHeight: 19, color: c.ink }}>{text(e)}</Text>
            <Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{fmtDate(new Date(e.created_at).toLocaleDateString("en-CA"))}</Text>
          </Pressable>
        </EnterView>
      ))}
    </View>
  );
}
