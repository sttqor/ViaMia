import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Compass, Map as MapIcon, Route as RouteIcon, Sparkles, User } from "lucide-react";
import { EXPERIENCES } from "./data";
import { useContent } from "./content-context";
import { cancelBookingRequest, submitBookingRequest } from "./api";
import { cancelLocal, dropRemoved } from "./account-merge";
import { useAccountSync } from "./useAccountSync";
import { onPushOpen } from "./push";
import { useSettings } from "./settings-context";
import { useRoles } from "./roles-context";
import { TabBar } from "./TabBar";
import { FlyLayer } from "./FlyLayer";
import { useMinimizeOnScroll } from "./useMinimizeOnScroll";
import { CityScreen } from "./CityPick.jsx";
import { cityOfPoint, editRoute, inCity, regionsOf } from "./cities";
import { trackUse } from "./track";
import { takeDay } from "./day-plan";
import { NO_FILTER } from "./tour-filter";
import { TipsScreen } from "./Tips.jsx";
import { LoginScreen } from "./Login.jsx";
import { oauthFailed } from "./supabase";
import { ErrorBoundary, Loader, OfflineBanner } from "./Status.jsx";
import { PrivacyScreen } from "./Privacy.jsx";
import { MyReviewsScreen } from "./Reviews.jsx";
import splashVideo from "./splash.mp4";
import { ExploreMap } from "./components/ui.jsx";
import { preloadMap, preloadMapScreen } from "./preload-map";
import { takeReopen } from "./stale-chunk";
import { HomeView } from "./views/HomeView.jsx";
import { RouteView } from "./views/RouteView.jsx";
import { ToursView } from "./views/ToursView.jsx";
import { ProfileView } from "./views/ProfileView.jsx";
import { Detail } from "./views/Detail.jsx";
import { Booking } from "./views/Booking.jsx";
import { BookAll } from "./views/BookAll.jsx";
import { bookableInRoute } from "./guided-route";
import { dayFromPath, tourFromPath } from "./place-card";
import { useLinkedDay } from "./useLinkedDay";
import { TicketView } from "./views/TicketView.jsx";
import { PayBackView } from "./views/PayBackView.jsx";
import { parsePayReturn } from "./pay-return.js";
import { ChatScreen } from "./booking/ChatScreen.jsx";

// Заставка при запуске: ролик с иконкой-дорогой — дорога идёт быстро, сборка логотипа в обычном темпе. Лежит поверх приложения,
// которое тем временем уже грузится, и плавно открывает его. Фон — цвет первого кадра ролика
// (как у заглушки в index.html), чтобы видео не выглядело отдельным окном.
// Пропускается тапом, при prefers-reduced-motion не показывается вовсе.
const SPLASH_SPEED = 1; // новый ролик (4,3 с) играем как есть
const SPLASH_LOGO_AT = 3.4; // с этой секунды ролика дорога сворачивается в логотип — играем как есть
const SPLASH_START_MS = 5000; // на медленной сети ролик стартует не сразу; не пошёл за это время — пропускаем
const SPLASH_SAFETY_MS = 7000; // только если видео зависло
const SPLASH_FADE_MS = 900; // = transition в .splash (index.css)
const SPLASH_FADE_EARLY_S = 0.6; // начинаем таять до конца ролика — приложение проступает сквозь логотип

function Splash({ onDone }) {
  const [hide, setHide] = useState(false);
  const doneRef = useRef(false);
  const videoRef = useRef(null);
  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setHide(true);
    setTimeout(onDone, SPLASH_FADE_MS);
  };
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      doneRef.current = true;
      onDone();
      return;
    }
    const v = videoRef.current;
    if (v) {
      v.defaultPlaybackRate = SPLASH_SPEED;
      v.playbackRate = SPLASH_SPEED;
      // автозапуск запрещён (режим энергосбережения на iOS и т.п.) — сразу в приложение, без пустого экрана
      v.play()?.catch(finish);
    }
    // ролик так и не пошёл — не держим пустой фон
    const noStart = setTimeout(() => {
      if (!v || v.paused || v.currentTime === 0) finish();
    }, SPLASH_START_MS);
    const safety = setTimeout(finish, SPLASH_SAFETY_MS);
    // скорость по кадру ролика: быстро до логотипа, потом 1×; заодно чинит сброс скорости на iOS
    let raf = 0;
    const tick = () => {
      if (v) {
        const rate = v.currentTime < SPLASH_LOGO_AT ? SPLASH_SPEED : 1;
        if (v.playbackRate !== rate) v.playbackRate = rate;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(noStart);
      clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={`splash ${hide ? "splash-hide" : ""}`} onClick={finish}>
      <video
        ref={videoRef}
        src={splashVideo}
        autoPlay
        muted
        playsInline
        preload="auto"
        onEnded={finish}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (v.duration && v.currentTime >= v.duration - SPLASH_FADE_EARLY_S) finish();
        }}
        onError={finish}
      />
    </div>
  );
}

const TABS = [
  { id: "home", key: "nav.home", Icon: Compass },
  { id: "map", key: "nav.map", Icon: MapIcon },
  { id: "route", key: "nav.route", Icon: RouteIcon, accent: true },
  { id: "tours", key: "nav.tours", Icon: Sparkles },
  { id: "profile", key: "nav.profile", Icon: User },
];

// кабинет агентства и модерация — экраны внутри приложения, грузятся только когда открыты
// вместе со списком мест карты — в первый файл не кладём
const SavedView = lazy(() => import("./views/SavedView.jsx").then((m) => ({ default: m.SavedView })));
const TranslatorScreen = lazy(() => import("./Translator.jsx").then((m) => ({ default: m.TranslatorScreen })));
const AgencyScreen = lazy(() => import("./agency/AgencyApp.jsx"));
const AdminScreen = lazy(() => import("./agency/AdminApp.jsx"));
const GuideScreen = lazy(() => import("./agency/GuideApp.jsx"));
// Сохранение на устройстве (localStorage может быть недоступен — тогда просто работаем в памяти).
// Избранное и маршрут храним как id туров (туры могут прийти из Supabase позже),
// а в брони — копию тура на момент бронирования, чтобы билет не пропал, если тур снимут.
const STORE_KEY = "osh-guide-v1";
const legacyTour = (id) => EXPERIENCES.find((e) => e.id === id);

function loadStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (!raw) return null;
    return {
      saved: new Set(dropRemoved(raw.saved)),
      route: dropRemoved(raw.route),
      bookings: (raw.bookings || [])
        .map((b) => (b.exp ? b : { ...b, exp: legacyTour(b.expId) })) // старый формат: только expId
        .filter((b) => b.exp),
    };
  } catch {
    return null;
  }
}

const initialStore = loadStore();
const DEFAULT_ROUTE = ["self-sulaiman", "self-center"];

// вернулись со страницы оплаты: адрес чистим сразу, чтобы перезагрузка не показала «проверяем оплату» снова
const payReturn = parsePayReturn(window.location.search);
if (payReturn) window.history.replaceState(window.history.state, "", window.location.pathname);
// пришли по ссылке на тур (/t/ID или /en/t/ID) или на день (/d/ID,ID)
const tourLink = tourFromPath(window.location.pathname);
const dayLink = dayFromPath(window.location.pathname);
const NO_DAY = [];
if (tourLink || dayLink) window.history.replaceState(window.history.state, "", "/");
const reopenTab = takeReopen();

// страницу обновили на открытом экране: запись в истории осталась от него, а открывается вкладка — без этого первая «назад» уходила впустую
if (window.history.state) window.history.replaceState({ screen: 0 }, "");

// ГЛАВНЫЙ ЭКСПОРТ
// Слой «полёта в маршрут» живёт рядом с экранами, чтобы работать и на экранах без нижней панели
export default function App() {
  const [splash, setSplash] = useState(!payReturn && !tourLink && !dayLink && !reopenTab);
  if (payReturn?.app) return <PayBackView code={payReturn.code} ok={payReturn.ok} />;
  return (
    <>
      <AppScreens />
      <FlyLayer />
      {splash && <Splash onDone={() => setSplash(false)} />}
    </>
  );
}

function AppScreens() {
  const { t, lang, travelMode, setTravelMode, cityId, setCity } = useSettings();
  const { city, cities, cityTours, byId, source, toursStatus } = useContent();
  // место на карте, которое надо открыть: ссылка «поделиться» /?place=ID или «Избранное»
  const [mapPlace, setMapPlace] = useState(() => {
    const id = new URLSearchParams(window.location.search).get("place");
    if (id) window.history.replaceState(window.history.state, "", window.location.pathname);
    return id;
  });
  const [tab, setTabState] = useState(mapPlace ? "map" : dayLink ? "route" : reopenTab || "home");
  const [mapStart, setMapStart] = useState(null); // "search" — со строки поиска на главной, "tours" и "saved" — «На карте» в турах и избранном
  const setTab = (next) => {
    if (next !== "map") setMapPlace(null); // ушли с карты — в следующий раз она откроется обычной
    setMapStart(null);
    setTabState(next);
  };
  useEffect(() => {
    const ids = [setTimeout(preloadMapScreen, 1500), setTimeout(preloadMap, 5000)];
    return () => ids.forEach(clearTimeout);
  }, []);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [tourFilter, setTourFilter] = useState(NO_FILTER);
  const [saved, setSaved] = useState(() => initialStore?.saved || new Set());
  const [selected, setSelected] = useState(null);
  // тур по ссылке: прогулка есть сразу, тур агентства — когда ответит база; его больше нет — обычный запуск
  const [linkId, setLinkId] = useState(tourLink);
  const linked = linkId ? byId(linkId) : null;
  if (linked || (linkId && source === "remote")) {
    setLinkId(null);
    if (linked) setSelected(linked);
  }
  const [dayIds, setDayIds] = useState(dayLink || NO_DAY);
  const linkedDay = useLinkedDay(dayIds);
  // новый человек пришёл сразу в тур: первые экраны не показываем, город — тот, где тур (сначала он: первый выбор города — не переход)
  useEffect(() => {
    if (travelMode !== null) return;
    // город уже выбран или открыт один — спрашивать нечего
    if (!selected) return cityId !== null || cities.length < 2 ? setTravelMode("self") : undefined;
    if (cityId === null) setCity(cityOfPoint(cities, city, selected));
    else setTravelMode("self");
  }, [selected, travelMode, cityId, cities, city, setCity, setTravelMode]);
  const [bookingExp, setBookingExp] = useState(null);
  const [ticket, setTicket] = useState(null);
  const [chatCode, setChatCode] = useState(null); // код брони, чей чат открыт (page === "chat")
  const [bookings, setBookings] = useState(() => initialStore?.bookings || []);
  const [navMin, setNavMin] = useMinimizeOnScroll();
  // экран поверх вкладок без своего тура: "saved" | "tips" | "chat" | null
  const [page, setPage] = useState(oauthFailed ? "login" : null);
  const [loginError, setLoginError] = useState(oauthFailed ? "login.errOAuth" : null); // не вошли через Google / Apple
  const [bookAllItems, setBookAllItems] = useState([]); // туры для экрана «бронь маршрута»
  // агентство и админ работают в своём кабинете, а не в туристическом приложении
  const roles = useRoles();
  const refreshRoles = roles.refresh;
  // после заявки агентства (экран кабинета закрыли) роль появляется — перечитываем при смене экрана
  useEffect(() => {
    refreshRoles();
  }, [page, refreshRoles]);
  // маршрут дня, открытый на карте кнопкой «навигация» ({ stops }), null — нет
  const [navPlan, setNavPlan] = useState(null);

  const [routeIds, setRouteIds] = useState(() => initialStore?.route || DEFAULT_ROUTE);
  const routeItems = useMemo(() => routeIds.map(byId).filter(Boolean), [routeIds, byId]);
  // на экране «Маршрут» — точки выбранного города, остальные ждут своего
  const cityRoute = useMemo(() => routeItems.filter((x) => inCity(x, city.id)), [routeItems, city.id]);
  const setCityRoute = (items) => setRouteIds((ids) => editRoute(ids, cityRoute.map((x) => x.id), items.map((x) => x.id)));

  // готовый день с главной или из «Маршрута»
  function onTakeDay(day) {
    setCityRoute(takeDay(cityRoute, day, DEFAULT_ROUTE));
    day.forEach((x) => trackUse("route_add", city.id, x.id));
    setTravelMode("self");
    setDayIds(NO_DAY);
    setTab("route");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // чью карту видели последней: откроют карту другого города — козёл пойдёт оттуда. Самый первый выбор города — не переход
  const [mapCity, setMapCity] = useState(city);
  if (travelMode === null && mapCity.id !== city.id) setMapCity(city);

  // точка тура на карте; она в другом городе — сначала переходим туда
  function showOnMap(exp) {
    const there = cityOfPoint(cities, city, exp);
    if (there !== city.id) setCity(there);
    setNavPlan({ stops: [{ lng: exp.lng, lat: exp.lat, label: exp.title }] });
    setTab("map");
  }

  // ── Аккаунт ───────────────────────────────────────────────────
  // Избранное, маршрут, брони и настройки сливаются с облаком при входе и
  // синхронизируются дальше; выход убирает личное с устройства (useAccountSync.js)
  const { account, rememberContact, updateAccount } = useAccountSync({
    byId,
    saved,
    setSaved,
    routeIds,
    setRouteIds,
    setBookings,
    onSignedOut: () => {
      setTicket(null);
      setPage((p) => (p === "chat" ? null : p));
    },
    defaultRoute: DEFAULT_ROUTE,
  });

  // Нажали на push брони: /?ticket=КОД при запуске или сообщение от воркера, если приложение открыто.
  // Билет открываем, когда бронь есть в списке (после входа она подтягивается из базы).
  const [pendingTicket, setPendingTicket] = useState(() => {
    const code = new URLSearchParams(window.location.search).get("ticket");
    if (code) window.history.replaceState(window.history.state, "", window.location.pathname);
    return code || payReturn?.code || null;
  });
  useEffect(() => onPushOpen((url) => setPendingTicket(url.searchParams.get("ticket"))), []);
  const pushBooking = pendingTicket ? bookings.find((x) => x.code === pendingTicket) : null;
  if (pushBooking) {
    // смена состояния во время рендера — так React советует подстраиваться под новые данные
    setPendingTicket(null);
    setTicket(pushBooking);
  }

  useEffect(() => {
    try {
      localStorage.setItem(
        STORE_KEY,
        JSON.stringify({ saved: [...saved], route: routeIds, bookings })
      );
    } catch {
      /* хранилище недоступно */
    }
  }, [saved, routeIds, bookings]);

  // При смене экрана — наверх
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, selected, bookingExp, ticket, page]);

  // Системная «назад» закрывает верхний экран, а не приложение:
  // каждое открытие кладёт запись в history, popstate снимает её.
  const depth = (page ? 1 : 0) + (selected ? 1 : 0) + (bookingExp ? 1 : 0) + (ticket ? 1 : 0);
  const prevDepth = useRef(0);
  useEffect(() => {
    if (depth > prevDepth.current) window.history.pushState({ screen: depth }, "");
    prevDepth.current = depth;
  }, [depth]);
  useEffect(() => {
    function onPop(e) {
      const target = e.state?.screen ?? 0;
      // экран уже закрыт кодом (бронь подтверждена/отменена) — запись лишняя, идём дальше назад
      if (target > depth) return window.history.back();
      // закрылось окно внутри верхнего экрана (useBackClose: вход в брони, карточка места) — экран остаётся
      if (target === depth) return;
      if (ticket) setTicket(null);
      else if (bookingExp) setBookingExp(null);
      else if (selected) setSelected(null);
      else if (page) setPage(null);
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [ticket, bookingExp, selected, page, depth]);
  // Кнопки «назад» в интерфейсе идут через history, чтобы стек не расходился
  const closeScreen = () => window.history.back();
  const openChat = (b) => {
    setChatCode(b.code);
    setPage("chat");
  };

  function toggleSave(id) {
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleRoute(exp) {
    if (!routeIds.includes(exp.id)) trackUse("route_add", regionsOf(exp)[0], exp.id);
    setRouteIds((prev) => (prev.includes(exp.id) ? prev.filter((id) => id !== exp.id) : [...prev, exp.id]));
  }

  // Заявка уходит в Supabase (если он настроен). Ошибка пробрасывается — экран брони её покажет.
  async function confirmBooking(entry) {
    const { synced, id } = await submitBookingRequest(entry, lang);
    const record = { ...entry, synced, id };
    setBookings((b) => [record, ...b.filter((x) => x.code !== record.code)]);
    rememberContact(entry);
    setBookingExp(null);
    setSelected(null);
    setPage(null);
    setTicket(record);
    setTab("profile");
  }

  // из колокольчика: открыть поездку по id брони
  function openBookingById(id) {
    const b = bookings.find((x) => x.id === id);
    if (b) setTicket(b);
    else setTab("profile");
  }

  // бронь маршрута (BookAll): каждая заявка добавляется сразу, по окончании — в профиль к броням
  async function addBooking(entry) {
    const { synced, id } = await submitBookingRequest(entry, lang);
    setBookings((b) => [{ ...entry, synced, id }, ...b.filter((x) => x.code !== entry.code)]);
  }
  function openBookAll() {
    setBookAllItems(bookableInRoute(bookings, cityRoute)); // снимок: отправленные не пропадут с экрана
    setPage("bookAll");
  }

  async function cancelBooking(entry) {
    if (entry.synced && !(await cancelBookingRequest(entry.code))) throw new Error("not cancellable"); // уже сгорела или отклонена
    setBookings((b) => cancelLocal(b, entry));
    setTicket(null);
  }

  if (roles.home === "/guide") {
    return (
      <ErrorBoundary full>
        <Suspense fallback={<Loader full />}>
          <GuideScreen account={account} onSaveAccount={updateAccount} />
        </Suspense>
      </ErrorBoundary>
    );
  }
  if (roles.home) {
    // у админа со своим агентством кабинет агентства открывается из модерации и закрывается назад в неё
    const inAgency = roles.home === "/agency" || page === "agency";
    const Screen = inAgency ? AgencyScreen : AdminScreen;
    return (
      <ErrorBoundary full>
        <Suspense fallback={<Loader full />}>
          <Screen
            account={account}
            onSaveAccount={updateAccount}
            onExit={roles.home === "/admin" && inAgency ? () => setPage(null) : null}
            onOpenAgency={roles.agency ? () => setPage("agency") : undefined}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }
  // новый человек выбирает город и сразу попадает в приложение. У кого приложение уже было — остаётся в Оше без вопросов
  if ((linkId || dayIds.length > 0) && travelMode === null && toursStatus === "loading") return <Loader full />;
  if (!selected && !linkedDay.length && travelMode === null && cityId === null && cities.length > 1) {
    const start = (next) => {
      setTravelMode("self"); // «сам | с гидом» дальше — во вкладке «Маршрут»
      if (next) setPage(next); // "agency": без входа кабинет сам покажет вход
    };
    return <CityScreen onPick={(id) => (setCity(id), start())} onAgency={() => start("agency")} onLogin={() => start("login")} />;
  }
  const chatBooking = page === "chat" ? bookings.find((b) => b.code === chatCode) : null;
  if (chatBooking) {
    return (
      <ChatScreen
        booking={chatBooking}
        side="tourist"
        onBack={closeScreen}
        onTicket={() => {
          // чат открыт из билета — он под чатом, просто назад; иначе билет занимает место чата
          if (ticket) return closeScreen();
          setPage(null);
          setTicket(chatBooking);
        }}
      />
    );
  }
  if (ticket) {
    // билет берём из списка броней — статус и детали обновляются, пока он открыт
    const live = bookings.find((b) => b.code === ticket.code) || ticket;
    return (
      <TicketView
        booking={live}
        payReturn={payReturn?.code === live.code ? payReturn : null}
        onClose={closeScreen}
        onCancel={cancelBooking}
        onNavigate={(exp) => {
          setTicket(null);
          showOnMap(exp);
        }}
        onOpenChat={openChat}
      />
    );
  }
  if (bookingExp)
    return <Booking exp={bookingExp} defaults={account} onBack={closeScreen} onConfirm={confirmBooking} />;
  if (selected) {
    return (
      <Detail
        key={selected.id}
        exp={selected}
        onOpenTour={setSelected}
        saved={saved.has(selected.id)}
        onBack={closeScreen}
        onToggleSave={toggleSave}
        onBook={setBookingExp}
        inRoute={routeIds.includes(selected.id)}
        onToggleRoute={toggleRoute}
        onOpenMap={(exp) => {
          setSelected(null);
          showOnMap(exp);
        }}
      />
    );
  }
  if (page === "saved") {
    return (
      <ErrorBoundary full>
      <Suspense fallback={<Loader full />}>
      <SavedView
        saved={saved}
        routeItems={routeItems}
        onBack={closeScreen}
        onOpen={setSelected}
        onToggleSave={toggleSave}
        onToggleRoute={toggleRoute}
        onMap={() => {
          setPage(null);
          setTab("map");
          setMapStart("saved");
        }}
        onOpenPlace={(p) => {
          setMapPlace(p.id);
          setPage(null);
          setTab("map");
        }}
        onGoToTours={() => {
          closeScreen();
          setTab("tours");
        }}
      />
      </Suspense>
      </ErrorBoundary>
    );
  }
  if (page === "translate") {
    return (
      <ErrorBoundary full>
        <Suspense fallback={<Loader full />}>
          <TranslatorScreen onBack={closeScreen} />
        </Suspense>
      </ErrorBoundary>
    );
  }
  if (page === "tips") return <TipsScreen onBack={closeScreen} />;
  if (page === "privacy") return <PrivacyScreen onBack={closeScreen} />;
  if (page === "terms") return <PrivacyScreen kind="terms" onBack={closeScreen} />;
  if (page === "reviews") return <MyReviewsScreen onBack={closeScreen} onOpenTour={setSelected} />;
  if (page === "payment") return <PrivacyScreen kind="payment" onBack={closeScreen} />;
  if (page === "login") return <LoginScreen initialError={loginError} onBack={closeScreen} />;
  if (page === "bookAll") {
    return (
      <BookAll
        items={bookAllItems}
        defaults={account}
        onBack={closeScreen}
        onBooked={addBooking}
        onDone={(contacts) => {
          rememberContact(contacts);
          setPage(null);
          setTab("profile");
        }}
      />
    );
  }
  if (page === "agency" || page === "admin") {
    const Screen = page === "agency" ? AgencyScreen : AdminScreen;
    return (
      <ErrorBoundary full>
        <Suspense fallback={<Loader full />}>
          <Screen onExit={closeScreen} account={account} onSaveAccount={updateAccount} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <div className="gyg-app ornament-bg">
      <OfflineBanner />
      {tab === "home" && (
        <HomeView
          onOpenTips={() => setPage("tips")}
          onOpenTranslator={() => setPage("translate")}
          onOpenBooking={openBookingById}
          onSearch={() => (setTab("map"), setMapStart("search"))}
          onOpen={setSelected}
          onAllTours={() => setTab("tours")}
          onTakeDay={onTakeDay}
        />
      )}

      {tab === "map" && (
        <ExploreMap key={city.id} from={mapCity} city={city} onArrive={setMapCity} items={cityTours} onOpen={(x) => (setMapPlace(null), setSelected(x))} nav={navPlan} onNavEnd={() => setNavPlan(null)} start={mapStart} placeId={mapPlace} onPlaceShown={() => setMapPlace(null)} saved={saved} onToggleSave={toggleSave} />
      )}

      {tab === "route" && (
        <RouteView
          items={cityRoute}
          setItems={setCityRoute}
          linkedDay={linkedDay}
          onTakeDay={onTakeDay}
          onGoToTours={() => setTab("tours")}
          onNavigate={(stops) => {
            if (stops.length === 0) return;
            setNavPlan({ stops });
            setTab("map");
          }}
          bookings={bookings}
          onBookAll={openBookAll}
          onOpenTicket={setTicket}
          onOpenChat={openChat}
          onOpenExp={setSelected}
          onNavigateTo={(exp) => {
            showOnMap(exp);
          }}
        />
      )}

      {tab === "tours" && (
        <ToursView
          query={query}
          setQuery={setQuery}
          category={category}
          setCategory={setCategory}
          filter={tourFilter}
          setFilter={setTourFilter}
          onMap={() => (setTab("map"), setMapStart("tours"))}
          onBook={setBookingExp}
          saved={saved}
          routeItems={routeItems}
          onOpen={setSelected}
          onToggleSave={toggleSave}
          onToggleRoute={toggleRoute}
        />
      )}

      {tab === "profile" && (
        <ProfileView
          account={account}
          onSaveAccount={updateAccount}
          bookings={bookings}
          onOpenTicket={setTicket}
          onOpenBooking={openBookingById}
          saved={saved}
          onOpenSaved={setSelected}
          onOpenSavedList={() => setPage("saved")}
          onOpenLogin={() => {
            setLoginError(null);
            setPage("login");
          }}
          onOpenAgency={() => setPage("agency")}
          onOpenAdmin={() => setPage("admin")}
          onOpenPrivacy={() => setPage("privacy")}
          onOpenTerms={() => setPage("terms")}
          onOpenPayment={() => setPage("payment")}
          onOpenReviews={() => setPage("reviews")}
          onGoToTours={() => setTab("tours")}
        />
      )}

      <TabBar
        tabs={TABS.map((tb) => ({ id: tb.id, Icon: tb.Icon, accent: tb.accent, label: t(tb.key) }))}
        activeId={tab}
        label={t("nav.label")}
        minimized={navMin}
        onExpand={() => setNavMin(false)}
        onSelect={(id) => {
          setNavMin(false);
          setTab(id);
        }}
        onReselect={() => {
          setNavMin(false);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </div>
  );
}
