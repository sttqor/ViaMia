import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { Image } from "expo-image";
import { router, useScrollToTop } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearTransition } from "react-native-reanimated";
import { Bell, Building2, Check, ChevronRight, CloudDownload, DollarSign, FileText, Globe, Heart, HelpCircle, LogOut, MessageSquare, Moon, Pencil, Share2, ShieldCheck, Trash2 } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { beenCount, savedPlaceCount } from "../../../../src/place-card";
import { splitTrips, toursDone } from "../../../../src/profile-card";
import { dayKey } from "../../../../src/guided-route";
import { useAuth } from "../../../../src/auth-context";
import { useContent } from "../../../../src/content-context";
import { deleteMyAccount } from "../../../../src/api";
import { useRoles } from "../../../lib/roles";
import { LANGUAGES, currencySymbol } from "../../../../src/i18n";
import { priceText } from "../../../../src/components/shared";
import { prettyPhone } from "../../../../src/phone";
import { useStore } from "../../../lib/store";
import { BellButton, Button, PressScale, Segmented } from "../../../lib/ui";
import { Toast } from "../../../lib/Toast";
import { ProfileCard, useShareCard } from "../../../lib/profile/ProfileCard";
import { LoginMethods } from "../../../lib/profile/Methods";
import { useAccount } from "../../../lib/profile/account";
import { SUPPORT_EMAIL } from "../../../../src/privacy-text";
import { TABBAR_SPACE } from "../../../lib/TabBar";
import { FONT, RADIUS, useColors } from "../../../lib/theme";
import { EASE_IN_OUT, STAGGER, enter } from "../../../lib/motion";
import { askPushPermission, pushPermission } from "../../../lib/push";
import { downloadOshMap, offlineMapSaved } from "../../../lib/map/offline";
import { tabScroll } from "../../../lib/fly";
import { TundukBg } from "../../../lib/Status";
import { EnterView } from "../../../lib/Enter";

// строка-кнопка: значок, подпись (и подпись мельче), справа значение и стрелка
function Row({ Icon, title, sub, value, onPress, danger, right }) {
  const c = useColors();
  const color = danger ? c.danger : c.accent;
  return (
    <PressScale onPress={onPress} disabled={!onPress} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
      <Icon color={color} size={16} />
      <View style={{ flex: 1 }}>
        <Text style={{ ...(sub ? FONT.bold : FONT.heavy), fontSize: 15, color: danger ? c.danger : c.ink }}>{title}</Text>
        {sub ? <Text style={{ ...FONT.ui, fontSize: 12, lineHeight: 17, color: c.muted }}>{sub}</Text> : null}
      </View>
      {value ? <Text style={{ ...FONT.ui, fontSize: 14, color: c.muted }}>{value}</Text> : null}
      {right || (onPress && <ChevronRight color={c.muted} size={16} />)}
    </PressScale>
  );
}

// профиль — как src/views/ProfileView.jsx
export default function ProfileScreen() {
  const s = useSettings();
  const { t, lang, loc, money, fmtDate, plural, theme, setTheme, currency, fmtRate, ratesDate, notifs, setNotifs } = s;
  const { enabled, user, signOut } = useAuth();
  const account = useAccount();
  const { allTours } = useContent();
  const { saved, bookings } = useStore();
  const c = useColors();
  const scroll = useRef(null);
  useScrollToTop(scroll);
  const [del, setDel] = useState({ ask: false, busy: false, err: null });
  const [deletedToast, setDeletedToast] = useState(false);
  const [offline, setOffline] = useState(() => ({ saved: offlineMapSaved(), pct: null, error: false }));
  const getOffline = () => {
    setOffline((o) => ({ ...o, pct: 0, error: false }));
    downloadOshMap((done, total) => setOffline((o) => ({ ...o, pct: Math.round((done / total) * 100) })))
      .then(() => setOffline({ saved: offlineMapSaved(), pct: null, error: false }))
      .catch(() => setOffline((o) => ({ ...o, pct: null, error: true })));
  };
  const hideDeleted = useCallback(() => setDeletedToast(false), []);
  const [tab, setTab] = useState("trips"); // "trips" | "saved" | "settings"
  const [shareError, setShareError] = useState(false);
  const hideShareError = useCallback(() => setShareError(false), []);
  // разрешение на push: запрет в телефоне — переключатель честно выключен, под ним — в настройки
  const [perm, setPerm] = useState("undetermined");
  useEffect(() => {
    pushPermission().then(setPerm);
    // вернулись из настроек телефона — разрешение могло поменяться
    const sub = AppState.addEventListener("change", (st) => st === "active" && pushPermission().then(setPerm));
    return () => sub.remove();
  }, []);
  const onNotifs = async (on) => {
    if (on && perm === "denied") return Linking.openSettings();
    setNotifs(on);
    if (on && perm !== "granted") setPerm(await askPushPermission(lang));
  };

  const my = useRoles();
  const savedRaw = allTours.filter((e) => saved.has(e.id));
  const savedN = savedRaw.length + savedPlaceCount(saved); // туры + места с карты
  const currentLang = LANGUAGES.find((l) => l.code === lang);

  const deleteAccount = () => {
    if (!del.ask) return setDel({ ask: true, busy: false, err: null });
    setDel({ ask: true, busy: true, err: null });
    deleteMyAccount()
      .then(() => (setDel({ ask: false, busy: false, err: null }), setDeletedToast(true), signOut()))
      .catch((e) => {
        const code = String(e?.message || "");
        setDel({ ask: false, busy: false, err: /agency_owner/.test(code) ? "agency" : /admin/.test(code) ? "admin" : "other" });
      });
  };

  const today = dayKey(new Date());
  const { upcoming, history } = splitTrips(bookings, today);
  const tours = toursDone(bookings, today);
  const places = beenCount(saved);
  const person = {
    name: user ? account?.name || t("login.account") : t("profile.guest"),
    since: user?.created_at ? t("pc.since", { y: new Date(user.created_at).getFullYear() }) : "",
    photo: (user && account?.avatar) || null,
    stats: [
      [tours, plural("pc.tours", tours)],
      [places, plural("pc.places", places)],
    ],
  };
  const { share, sharing, story } = useShareCard(person);
  const onShare = () => {
    if (!account?.name) return router.push("/profile-edit"); // карточка без имени никому не нужна
    share().catch(() => setShareError(true));
  };

  const card = { padding: 16, borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, gap: 12 };
  const muted = { ...FONT.ui, fontSize: 12, lineHeight: 17, color: c.muted };
  const label = { ...FONT.heavy, fontSize: 15, color: c.ink };
  const divider = <View style={{ height: 1, backgroundColor: c.line }} />;
  const blocks = [];
  // RISE + STAGGER сайта: снизу на 12, 350 мс, шаг 30 мс, старт через 80 мс
  const block = (key, el) => blocks.push(<EnterView key={key} entering={enter(80 + Math.min(blocks.length, 10) * STAGGER, 350)}>{el}</EnterView>);

  const trip = (b) => {
    const e = loc(b.exp);
    const st = b.status || "pending";
    return (
      <PressScale key={b.code} layout={LinearTransition.duration(280).easing(EASE_IN_OUT)} onPress={() => router.push(`/ticket/${b.code}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Image source={e.image} style={{ width: 52, height: 52, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
        <View style={{ flex: 1 }}>
          <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }} numberOfLines={1}>{e.title}</Text>
          <Text style={muted}>{`${fmtDate(b.date)} · ${plural("pl.guests", b.guests)} · ${b.code}`}</Text>
          <Text style={{ ...FONT.bold, fontSize: 12, color: st === "confirmed" || st === "done" ? c.success : c.muted }}>{t(`trip.status.${st}`)}</Text>
        </View>
        <ChevronRight color={c.muted} size={16} />
      </PressScale>
    );
  };
  block("card", <ProfileCard card={person} />);

  block(
    "acts",
    <View style={{ gap: 10 }}>
      {user ? (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button icon={<Share2 color={c.onDark} size={18} />} title={t("map.poi.share")} onPress={onShare} disabled={sharing} />
          </View>
          <PressScale onPress={() => router.push("/profile-edit")} accessibilityRole="button" accessibilityLabel={t("profile.edit")} style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
            <Pencil color={c.ink} size={18} />
          </PressScale>
        </View>
      ) : (
        <Button title={t(enabled ? "login.cta" : "profile.soon")} disabled={!enabled} onPress={() => router.push("/login")} />
      )}
      {(!user || places === 0) && <Text style={[muted, { textAlign: "center" }]}>{t(user ? "pc.hint" : "profile.guestNote")}</Text>}
    </View>
  );

  block(
    "tabs",
    <Segmented
      label={t("profile.title")}
      value={tab}
      onChange={setTab}
      options={[
        { value: "trips", label: t("profile.trips") },
        { value: "saved", label: t("saved.title") },
        { value: "settings", label: t("profile.settings") },
      ]}
    />
  );

  if (tab === "trips") {
    block(
      "trips",
      <View style={card}>
        {upcoming.length === 0 ? (
          <>
            <Text style={[muted, { fontSize: 14, lineHeight: 20 }]}>{t("profile.noTickets")}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Button title={t("profile.seeTours")} onPress={() => router.navigate("/tours")} />
            </View>
          </>
        ) : (
          upcoming.map(trip)
        )}
      </View>
    );
    if (history.length > 0)
      block(
        "history",
        <View style={card}>
          <Text style={label}>{t("profile.history", { n: history.length })}</Text>
          {history.map(trip)}
        </View>
      );
  }

  if (tab === "saved") {
    block(
      "saved",
      <View style={card}>
        <Pressable onPress={() => router.push("/saved")} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Heart color={c.accent} size={16} />
          <Text style={[label, { flex: 1 }]}>{t("profile.saved", { n: savedN })}</Text>
          <Text style={{ ...FONT.heavy, fontSize: 14, color: c.accent }}>{t("saved.all")}</Text>
          <ChevronRight color={c.accent} size={18} />
        </Pressable>
        {savedN === 0 ? (
          <Text style={[muted, { fontSize: 14, lineHeight: 20 }]}>{t("profile.noSaved")}</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {savedRaw.map((raw) => {
              const e = loc(raw);
              return (
                <Pressable key={e.id} onPress={() => router.push(`/tour/${encodeURIComponent(e.id)}`)} style={{ width: 150, borderRadius: 14, overflow: "hidden", borderWidth: 1, borderColor: c.line }}>
                  <Image source={e.image} style={{ height: 90, backgroundColor: c.bg2 }} contentFit="cover" />
                  <View style={{ padding: 8, gap: 2 }}>
                    <Text numberOfLines={2} style={{ ...FONT.bold, fontSize: 13, color: c.ink }}>{e.title}</Text>
                    <Text style={muted}>{priceText(e, t, money)}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>
    );
  }

  const offBusy = offline.pct != null;
  if (tab === "settings") {
    if (user)
      block(
        "account",
        <View style={[card, { gap: 4 }]}>
          <Text style={muted} numberOfLines={1}>{user.email || prettyPhone(user.phone)}</Text>
          <Row Icon={MessageSquare} title={t("rev.mine")} onPress={() => router.push("/my-reviews")} />
          {divider}
          <Row Icon={LogOut} title={t("login.out")} onPress={signOut} />
        </View>
      );

    block("lang", <View style={card}><Row Icon={Globe} title={t("profile.language")} value={currentLang?.native} onPress={() => router.push("/pick?kind=lang")} /></View>);

    block(
      "currency",
      <View style={card}>
        <Row Icon={DollarSign} title={t("profile.currency")} value={`${currencySymbol(currency, lang)} ${currency}`} onPress={() => router.push("/pick?kind=currency")} />
        {currency !== "USD" && <Text style={muted}>{ratesDate ? t("profile.ratesLive", { rate: fmtRate(currency), date: fmtDate(ratesDate) }) : t("profile.ratesNote")}</Text>}
      </View>
    );

    // карта без интернета — как OfflineMapRow на сайте
    block(
      "offline",
      <View style={card}>
        <Row
          Icon={offline.saved && !offBusy ? Check : CloudDownload}
          title={t("offline.title")}
          sub={offBusy ? t("offline.progress", { pct: offline.pct }) : offline.error ? t("offline.error") : offline.saved ? t("offline.saved", { date: fmtDate(offline.saved.slice(0, 10)) }) : t("offline.get")}
          onPress={offBusy ? undefined : getOffline}
        />
        {offBusy && (
          <View style={{ height: 4, borderRadius: 2, overflow: "hidden", backgroundColor: c.bg2 }}>
            <View style={{ height: 4, width: `${offline.pct}%`, backgroundColor: c.accent }} />
          </View>
        )}
      </View>
    );

    block(
      "notifs",
      <View style={card}>
        <Row Icon={Bell} title={t("profile.notifs")} right={<Switch value={notifs && perm !== "denied"} onValueChange={onNotifs} trackColor={{ true: c.accent, false: c.line }} thumbColor={c.onDark} />} />
        {perm === "denied" ? (
          <Pressable onPress={() => Linking.openSettings()}>
            <Text style={muted}>{t("profile.notifsBlockedApp")}</Text>
          </Pressable>
        ) : notifs && enabled && !user ? (
          <Text style={muted}>{t("profile.notifsLogin")}</Text>
        ) : null}
      </View>
    );

    block(
      "theme",
      <View style={card}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Moon color={c.accent} size={16} />
          <Text style={label}>{t("profile.theme")}</Text>
        </View>
        <Segmented label={t("profile.theme")} value={theme} onChange={setTheme} options={["light", "dark", "system"].map((v) => ({ value: v, label: t(`theme.${v}`) }))} />
        {theme === "system" && <Text style={muted}>{t("theme.systemNote")}</Text>}
      </View>
    );

    block(
      "help",
      <View style={[card, { gap: 4 }]}>
        <Row Icon={HelpCircle} title={t("profile.help")} sub={SUPPORT_EMAIL} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} />
        {divider}
        <Row Icon={ShieldCheck} title={t("profile.privacy")} onPress={() => router.push("/privacy?kind=privacy")} />
        {divider}
        <Row Icon={FileText} title={t("profile.terms")} onPress={() => router.push("/privacy?kind=terms")} />
      </View>
    );

    if (user) block("methods", <LoginMethods />);

    block(
      "partners",
      <View style={[card, { gap: 4 }]}>
        <Row Icon={Building2} title={my.agency ? my.agency.name : t("profile.agencyTitle")} sub={my.agency ? t(`profile.agency.${my.agency.status}`) : t("profile.agencyText")} onPress={() => router.push("/agency")} />
        {divider}
        <Row Icon={ShieldCheck} title={t(my.admin ? "profile.adminTitle" : "profile.adminAsk")} sub={t(my.admin ? "profile.adminText" : "profile.adminAskText")} onPress={() => router.push("/admin")} />
      </View>
    );

    if (user)
      block(
        "delete",
        <View style={card}>
          <Row
            Icon={Trash2}
            danger
            title={t(del.ask ? "profile.deleteConfirm" : "profile.delete")}
            sub={del.err ? t(`profile.deleteErr.${del.err}`) : t(del.ask ? "profile.deleteWarn" : "profile.deleteText")}
            onPress={del.busy ? null : deleteAccount}
          />
          {del.ask && !del.busy && (
            <>
              {divider}
              <Row Icon={ChevronRight} title={t("common.cancel")} onPress={() => setDel({ ask: false, busy: false, err: null })} />
            </>
          )}
        </View>
      );
  }

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <TundukBg />
      <ScrollView ref={scroll} onScroll={tabScroll} scrollEventThrottle={16} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: TABBAR_SPACE + 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", minHeight: 44 }}>
          <Text style={{ flex: 1, ...FONT.display, fontSize: 30, color: c.ink }}>{t("profile.title")}</Text>
          <BellButton />
        </View>
        {blocks}
      </ScrollView>
      {story}
      <Toast show={deletedToast} onHide={hideDeleted}>{t("profile.deleted")}</Toast>
      <Toast show={shareError} onHide={hideShareError}>{t("pc.error")}</Toast>
    </SafeAreaView>
  );
}
