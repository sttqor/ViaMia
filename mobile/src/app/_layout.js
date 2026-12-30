import { useEffect, useRef, useState } from "react";
import { Stack, router, usePathname } from "expo-router";
import { AppState } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Splash } from "../../lib/Splash";
import { Onboarding } from "../../lib/Onboarding";
import { CityScreen } from "../../lib/CityPick";
import { CityTravel } from "../../lib/CityTravel";
import { isShownCity } from "../../lib/shownCity";
import { useContent } from "../../../src/content-context";
import { ErrorBoundary, OfflineBanner } from "../../lib/Status";
import { UpdateGate } from "../../lib/UpdateGate";
import { FlyLayer } from "../../lib/FlyLayer";
import { useSettings } from "../../../src/settings-context";
import { StatusBar } from "expo-status-bar";
import { useFonts, Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { PlayfairDisplay_700Bold } from "@expo-google-fonts/playfair-display";
import { SettingsProvider } from "../../../src/SettingsProvider";
import { AuthProvider } from "../../../src/AuthProvider";
import { ContentProvider } from "../../../src/ContentProvider";
import { refreshRates } from "../../../src/rates";
import { useColors } from "../../lib/theme";
import { StoreProvider } from "../../lib/store";
import { RolesProvider, useRoles } from "../../lib/roles";
import { signInWithProvider } from "../../lib/oauth";
import { PushSync } from "../../lib/PushSync";
import { unsubscribePush } from "../../lib/push";

function Screens() {
  const c = useColors();
  const [splash, setSplash] = useState(true);
  const { travelMode, setTravelMode, cityId, setCity } = useSettings();
  const { city, cities } = useContent();
  const onMap = usePathname() === "/map";
  // город сменился — козёл идёт по карте, пока грузится новая (как в src/App.jsx)
  const [seenCity, setSeenCity] = useState(city);
  const [travel, setTravel] = useState(null); // { from, to }
  if (seenCity.id !== city.id) {
    setSeenCity(city);
    if (travelMode !== null) setTravel({ from: seenCity, to: city });
  }
  const { home } = useRoles();
  const afterPick = useRef(null); // куда перейти после первого экрана
  const pickRole = (role) => {
    afterPick.current = { agency: "/agency", login: "/login" }[role] ?? null;
    setTravelMode("self"); // «сам | с гидом» дальше — во вкладке «Туры»
  };
  // турагентство — сразу на вход в кабинет (/agency без входа показывает форму входа), «уже есть аккаунт» — на вход; ждём, пока смонтируется Stack
  useEffect(() => {
    const path = afterPick.current;
    if (!path || travelMode === null) return;
    afterPick.current = null;
    const id = setTimeout(() => router.push(path), 0);
    return () => clearTimeout(id);
  }, [travelMode]);
  // агентство и админ работают в своём кабинете: туристические вкладки им не показываем
  useEffect(() => {
    if (!home) return;
    if (router.canDismiss()) router.dismissAll();
    router.replace(home);
  }, [home]);
  // вернулись в приложение — курсы валют обновятся, если кэш устарел (как visibilitychange в вебе)
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "active" && refreshRates());
    return () => sub.remove();
  }, []);
  const first = travelMode === null && !splash && !home; // новый человек: сначала город, потом «турист или турагентство»
  return (
    <>
      <StatusBar style={c.dark ? "light" : "dark"} />
      {/* первый запуск: «турист или турагентство» */}
      {/* как <ErrorBoundary full> и <OfflineBanner /> в src/App.jsx */}
      <ErrorBoundary full>
        {first && cityId === null && cities.length > 1 ? <CityScreen onPick={setCity} /> : first ? <Onboarding onPick={pickRole} /> : <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: "slide_from_right" }} />}
      </ErrorBoundary>
      <OfflineBanner />
      <FlyLayer />
      {travel && !home && <CityTravel from={travel.from} to={travel.to} isReady={() => !onMap || isShownCity(city.id)} onDone={() => setTravel(null)} />}
      {splash && <Splash bg={c.bg} onDone={() => setSplash(false)} />}
    </>
  );
}

export default function RootLayout() {
  const [fontsReady, fontsError] = useFonts({
    Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold, PlayfairDisplay_700Bold,
    // цифры как на часах — подставляет lib/osh-text/OshText.js в любой Text
    EtnoDigits500: require("../../assets/fonts/etno-digits-500.ttf"),
    EtnoDigits700: require("../../assets/fonts/etno-digits-700.ttf"),
    EtnoDigits800: require("../../assets/fonts/etno-digits-800.ttf"),
    Etno: require("../../assets/fonts/etno-700.ttf"),
  });
  if (!fontsReady && !fontsError) return null; // заставка висит, пока грузятся шрифты
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SettingsProvider>
      <AuthProvider oauth={signInWithProvider} beforeSignOut={unsubscribePush}>
        <ContentProvider>
          <StoreProvider>
            <RolesProvider>
              <PushSync />
              <UpdateGate>
                <Screens />
              </UpdateGate>
            </RolesProvider>
          </StoreProvider>
        </ContentProvider>
      </AuthProvider>
    </SettingsProvider>
    </GestureHandlerRootView>
  );
}
