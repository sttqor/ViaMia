import { useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Image } from "expo-image";
import { router, useScrollToTop } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearTransition } from "react-native-reanimated";
import { Building2, ChevronRight, CreditCard, DollarSign, FileText, Globe, Heart, HelpCircle, LogOut, MessageSquare, Pencil, Share2, ShieldCheck, Trash2, UserRound } from "lucide-react-native";
import { useSettings } from "../../../../src/settings-context";
import { savedPlaces } from "../../../../src/place-card";
import { usePlaces } from "../../../../src/places";
import { splitTrips, toursDone } from "../../../../src/profile-card";
import { dayKey } from "../../../../src/guided-route";
import { useAuth } from "../../../../src/auth-context";
import { useContent } from "../../../../src/content-context";
import { deleteMyAccount, paymentsOn } from "../../../../src/api";
import { useRoles } from "../../../lib/roles";
import { LANGUAGES, currencySymbol } from "../../../../src/i18n";
import { priceText } from "../../../../src/components/shared";
import { prettyPhone } from "../../../../src/phone";
import { useStore } from "../../../lib/store";
import { BellButton, Button, PressScale, Segmented } from "../../../lib/ui";
import { Toast } from "../../../lib/Toast";
import { ProfileCard, useShareCard } from "../../../lib/profile/ProfileCard";
import { Divider, NotifsRow, Row, ThemeRow } from "../../../lib/profile/rows";
import { LoginMethods } from "../../../lib/profile/Methods";
import { useAccount } from "../../../lib/profile/account";
import { SUPPORT_EMAIL } from "../../../../src/privacy-text";
import { writeSupport } from "../../../lib/support";
import { TABBAR_SPACE } from "../../../lib/TabBar";
import { FONT, cardBox, useColors } from "../../../lib/theme";
import { EASE_IN_OUT, STAGGER, enter } from "../../../lib/motion";
import { OfflineRow } from "../../../lib/profile/OfflineRow";
import { tabScroll } from "../../../lib/fly";
import { TundukBg } from "../../../lib/Status";
import { EnterView } from "../../../lib/Enter";

// профиль — как src/views/ProfileView.jsx
export default function ProfileScreen() {
  const s = useSettings();
  const { t, lang, loc, fmtWhen, money, fmtDate, plural, theme, currency, fmtRate, ratesDate } = s;
  const { enabled, user, signOut } = useAuth();
  const account = useAccount();
  const { allTours, city, cities } = useContent();
  const allPlaces = usePlaces(cities);
  const { saved, bookings } = useStore();
  const c = useColors();
  const scroll = useRef(null);
  useScrollToTop(scroll);
  const [del, setDel] = useState({ ask: false, busy: false, err: null });
  const [deletedToast, setDeletedToast] = useState(false);
  const hideDeleted = useCallback(() => setDeletedToast(false), []);
  const [picked, setTab] = useState(null); // "trips" | "saved" | "settings"
  // гостю без поездок сразу нужное в дороге: язык, валюта, карта без сети
  const tab = picked ?? (user || bookings.length > 0 ? "trips" : "settings");
  const [shareError, setShareError] = useState(false);
  const hideShareError = useCallback(() => setShareError(false), []);
  const my = useRoles();
  const savedRaw = allTours.filter((e) => saved.has(e.id));
  const savedN = savedRaw.length + savedPlaces(saved, allPlaces).length; // как в saved.js: места закрытых городов не считаем
  const currentLang = LANGUAGES.find((l) => l.code === lang);

  const deleteAccount = () => {
    if (!del.ask) return setDel({ ask: true, busy: false, err: null });
    setDel({ ask: true, busy: true, err: null });
    deleteMyAccount()
      .then(() => (setDel({ ask: false, busy: false, err: null }), setDeletedToast(true), signOut()))
      .catch((e) => {
        const code = String(e?.message || "");
        setDel({ ask: false, busy: false, err: /agency_owner/.test(code) ? "agency" : /paid_booking/.test(code) ? "paid" : /admin/.test(code) ? "admin" : "other" });
      });
  };

  const today = dayKey(new Date());
  const { upcoming, history } = splitTrips(bookings, today);
  const tours = toursDone(bookings, today);
  const person = {
    name: user ? account?.name || t("login.account") : t("profile.guest"),
    since: user?.created_at ? t("pc.since", { y: new Date(user.created_at).getFullYear() }) : "",
    photo: (user && account?.avatar) || null,
    stats: [[tours, plural("pc.tours", tours)]],
  };
  const { share, sharing, story } = useShareCard(person);
  const onShare = () => {
    if (!account?.name) return router.push("/profile-edit?focus=name"); // карточка без имени никому не нужна
    share().catch(() => setShareError(true));
  };

  const card = { padding: 16, ...cardBox(c), gap: 12 };
  const muted = { ...FONT.ui, fontSize: 11, lineHeight: 15, color: c.muted };
  const label = { ...FONT.heavy, fontSize: 16, color: c.ink };
  const divider = <Divider />;
  const blocks = [];
  // RISE + STAGGER сайта: снизу на 12, 350 мс, шаг 30 мс, старт через 80 мс
  const block = (key, el) => blocks.push(<EnterView key={key} entering={enter(80 + Math.min(blocks.length, 10) * STAGGER, 350)}>{el}</EnterView>);

  const trip = (b) => {
    const e = loc(b.exp);
    const st = b.status || "pending";
    return (
      <PressScale key={b.code} layout={LinearTransition.duration(280).easing(EASE_IN_OUT)} onPress={() => router.push(`/ticket/${b.code}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Image source={e.image?.replace("/960px-", "/250px-")} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.bg2 }} contentFit="cover" />
        <View style={{ flex: 1 }}>
          <Text style={{ ...FONT.heavy, fontSize: 13, color: c.ink }}>{e.title}</Text>
          <Text style={muted}>{`${fmtDate(b.date)} · ${plural("pl.guests", b.guests)} · ${b.code}`}</Text>
          <Text style={{ ...FONT.bold, fontSize: 11, color: st === "confirmed" || st === "done" ? c.success : c.muted }}>{t(`trip.status.${st}`)}</Text>
        </View>
        <ChevronRight color={c.muted} size={16} />
      </PressScale>
    );
  };
  // «куплено 25 дек., 9:34» между линиями — .wave-divider сайта
  const boughtAt = (iso) => fmtWhen(new Date(iso), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const bought = (b) =>
    b.createdAt ? (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
        <Text style={muted}>{t("profile.boughtAt", { time: boughtAt(b.createdAt) })}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
      </View>
    ) : null;
  // большая карточка — когда есть что показать: после первой поездки
  if (tours > 0) {
    block("card", <ProfileCard card={person} onEdit={user ? (what) => router.push(what === "name" ? "/profile-edit?focus=name" : "/profile-edit") : undefined} />);
    if (user) block("acts", <Button icon={<Share2 color={c.onDark} size={18} />} title={t("map.poi.share")} onPress={onShare} disabled={sharing} />);
  }
  const face = { width: 52, height: 52, borderRadius: 26, backgroundColor: c.bg2, alignItems: "center", justifyContent: "center" };
  if (tours === 0 && user) {
    block(
      "me",
      <PressScale accessibilityRole="button" accessibilityLabel={t("profile.edit")} onPress={() => router.push("/profile-edit")} style={[card, { flexDirection: "row", alignItems: "center" }]}>
        {person.photo ? <Image source={person.photo} style={face} contentFit="cover" /> : <View style={face}><Text style={{ ...FONT.heavy, fontSize: 22, color: c.accentDark }}>{person.name.trim().charAt(0).toUpperCase()}</Text></View>}
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{person.name}</Text>
          <Text style={muted}>{t("pc.hint")}</Text>
        </View>
        <Pencil color={c.muted} size={16} />
      </PressScale>
    );
  }
  if (!user) {
    block(
      "guest",
      <View style={card}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={face}><UserRound color={c.accentDark} size={22} /></View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{t("profile.guestTitle")}</Text>
            <Text style={muted}>{t("profile.guestText")}</Text>
          </View>
        </View>
        <Button title={t(enabled ? "login.cta" : "profile.soon")} disabled={!enabled} onPress={() => router.push("/login")} />
      </View>
    );
  }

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
            <Text style={[muted, { fontSize: 13, lineHeight: 19 }]}>{t("profile.noTickets")}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Button title={t("profile.seeTours")} onPress={() => router.navigate("/tours")} />
            </View>
          </>
        ) : (
          upcoming.flatMap((b, i) => (i ? [<Divider key={`d-${b.code}`} />, trip(b)] : [trip(b)]))
        )}
      </View>
    );
    if (history.length > 0)
      block(
        "history",
        <View style={card}>
          <Text style={label}>{t("profile.history", { n: history.length })}</Text>
          {history.map((b) => (
            <View key={b.code} style={{ gap: 8 }}>
              {bought(b)}
              {trip(b)}
            </View>
          ))}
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
          {savedN > 0 && (
            <>
              <Text style={{ ...FONT.heavy, fontSize: 13, color: c.accentDark }}>{t("saved.all")}</Text>
              <ChevronRight color={c.accentDark} size={18} />
            </>
          )}
        </Pressable>
        {savedN === 0 ? (
          <Text style={[muted, { fontSize: 13, lineHeight: 19 }]}>{t("profile.noSaved")}</Text>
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

    // все настройки одной карточкой, строки через линию — как на сайте
    block(
      "prefs",
      <View style={[card, { gap: 4 }]}>
        <Row Icon={Globe} title={t("profile.language")} value={currentLang?.native} onPress={() => router.push("/pick?kind=lang")} />
        {divider}
        <Row Icon={DollarSign} title={t("profile.currency")} value={`${currencySymbol(currency, lang)} ${currency}`} onPress={() => router.push("/pick?kind=currency")} />
        {currency !== "USD" && <Text style={muted}>{ratesDate ? t("profile.ratesLive", { rate: fmtRate(currency), date: fmtDate(ratesDate) }) : t("profile.ratesNote")}</Text>}
        {divider}
        <OfflineRow key={city.id} />
        {divider}
        <NotifsRow />
        {divider}
        <ThemeRow />
        {theme === "system" && <Text style={muted}>{t("theme.systemNote")}</Text>}
      </View>
    );

    block(
      "help",
      <View style={[card, { gap: 4 }]}>
        <Row Icon={HelpCircle} title={t("profile.help")} sub={SUPPORT_EMAIL} onPress={() => writeSupport()} />
        {divider}
        <Row Icon={ShieldCheck} title={t("profile.privacy")} onPress={() => router.push("/privacy?kind=privacy")} />
        {divider}
        <Row Icon={FileText} title={t("profile.terms")} onPress={() => router.push("/privacy?kind=terms")} />
        {/* страница оплаты картой — только когда оплата подключена */}
        {paymentsOn && (
          <>
            {divider}
            <Row Icon={CreditCard} title={t("profile.payment")} onPress={() => router.push("/privacy?kind=payment")} />
          </>
        )}
      </View>
    );

    if (user) block("methods", <LoginMethods />);

    block(
      "partners",
      <View style={[card, { gap: 4 }]}>
        <Row Icon={Building2} title={my.agency ? my.agency.name : t("profile.agencyTitle")} sub={my.agency ? t(`profile.agency.${my.agency.status}`) : t("profile.agencyText")} onPress={() => router.push("/agency")} />
        {/* модерация видна только админам, как на сайте (права всё равно проверяет база) */}
        {my.admin && (
          <>
            {divider}
            <Row Icon={ShieldCheck} title={t("profile.adminTitle")} sub={t("profile.adminText")} onPress={() => router.push("/admin")} />
          </>
        )}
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
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: c.bgWarm }}>
      <TundukBg />
      <ScrollView ref={scroll} onScroll={tabScroll} scrollEventThrottle={16} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: TABBAR_SPACE + 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", minHeight: 44 }}>
          <Text style={{ flex: 1, ...FONT.display, letterSpacing: 0, fontSize: 22, color: c.ink }}>{t("profile.title")}</Text>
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
