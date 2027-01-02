// Загрузка, ошибки и «нет интернета» — как src/Status.jsx: түндүк крутится при загрузке, полоска «кочкор мүйүз».
import { Component, useEffect, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Sentry from "@sentry/react-native";
import NetInfo from "@react-native-community/netinfo";
import { RotateCw, WifiOff } from "lucide-react-native";
import { useSettings } from "../../src/settings-context";
import { ORN_BAND, TUNDUK } from "../../src/ornaments";
import { Button } from "./ui";
import { spring } from "./motion";
import { FONT, useColors } from "./theme";
import { EnterView } from "./Enter";

export function Tunduk({ size = 56, color, opacity = 1 }) {
  const c = useColors();
  return (
    <Svg width={size} height={size} viewBox={TUNDUK.viewBox} opacity={opacity}>
      <G fill="none" stroke={color || c.accent} strokeLinecap="round">
        {TUNDUK.rings.map((r) => (
          <Circle key={r.r} cx={100} cy={100} r={r.r} strokeWidth={r.width} />
        ))}
        <Path d={TUNDUK.lines.d} strokeWidth={TUNDUK.lines.width} />
      </G>
    </Svg>
  );
}

// фон экрана — как .ornament-bg::before в src/index.css: один тонкий түндүк чуть выше центра,
// терракота 9 % (в тёмной теме золото). Ставится первым ребёнком корня экрана — остальное рисуется поверх
export function TundukBg() {
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const size = Math.min(width * 0.78, 336);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: (width - size) / 2, top: height * 0.45 - size / 2 }}>
      <Tunduk size={size} color={c.dark ? c.gold : c.accent} opacity={0.09} />
    </View>
  );
}

// полоска узора: повтор 32×12 золотом
export function OrnBand({ width = 120 }) {
  const c = useColors();
  const n = Math.ceil(width / ORN_BAND.w);
  return (
    <Svg width={width} height={ORN_BAND.h} opacity={0.9}>
      <G fill="none" stroke={c.gold} strokeWidth={ORN_BAND.width} strokeLinecap="round">
        {Array.from({ length: n }, (_, i) => (
          <G key={i} transform={`translate(${i * ORN_BAND.w} 0)`}>
            {ORN_BAND.d.map((d) => (
              <Path key={d} d={d} />
            ))}
          </G>
        ))}
      </G>
    </Svg>
  );
}

function Spin({ children }) {
  const reduce = useReducedMotion();
  const a = useSharedValue(0);
  useEffect(() => {
    if (!reduce) a.set(withRepeat(withTiming(360, { duration: 2400, easing: Easing.linear }), -1, false));
  }, [a, reduce]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${a.value}deg` }], opacity: reduce ? 0.6 : 1 }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

export function Loader({ full = false, label }) {
  const { t } = useSettings();
  const c = useColors();
  return (
    <View accessibilityRole="progressbar" accessibilityLiveRegion="polite" style={[{ alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 32, paddingHorizontal: 20 }, full && { flex: 1, backgroundColor: c.bg }]}>
      <Spin>
        <Tunduk />
      </Spin>
      <Text style={{ ...FONT.bold, fontSize: 13, color: c.muted }}>{label || t("status.loading")}</Text>
    </View>
  );
}

export function ErrorView({ title, text, onRetry, full = false, offline = false }) {
  const { t } = useSettings();
  const c = useColors();
  return (
    <View accessibilityRole="alert" style={[{ alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 32, paddingHorizontal: 20 }, full && { flex: 1, backgroundColor: c.bg }]}>
      <Tunduk size={64} opacity={0.85} />
      <Text style={{ ...FONT.display, fontSize: 17, color: c.ink, textAlign: "center" }}>{title || t(offline ? "status.offlineTitle" : "status.errorTitle")}</Text>
      <Text style={{ maxWidth: 300, ...FONT.ui, fontSize: 13, lineHeight: 19, color: c.muted, textAlign: "center" }}>{text || t(offline ? "status.offlineText" : "status.errorText")}</Text>
      <OrnBand />
      {onRetry && (
        <View style={{ marginTop: 6 }}>
          <Button title={t("status.retry")} icon={<RotateCw color={c.onDark} size={16} />} onPress={onRetry} />
        </View>
      )}
    </View>
  );
}

// любая неожиданная ошибка в экране → понятный экран с «повторить», а не белая пустота
export class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error(error);
    // пойманную ошибку Sentry сам не видит (без ключа вызов ничего не делает)
    Sentry.captureException(error, { contexts: { react: { componentStack: info?.componentStack } } });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return <ErrorView full={this.props.full} onRetry={() => (this.setState({ error: null }), this.props.onReset?.())} />;
  }
}

const bannerIn = () => {
  "worklet";
  return { initialValues: { opacity: 0, transform: [{ translateY: -40 }] }, animations: { opacity: withTiming(1, spring(320)), transform: [{ translateY: withTiming(0, spring(320)) }] } };
};
const bannerOut = () => {
  "worklet";
  return { initialValues: { opacity: 1, transform: [{ translateY: 0 }] }, animations: { opacity: withTiming(0, spring(320)), transform: [{ translateY: withTiming(-40, spring(320)) }] } };
};

// тонкая плашка сверху, пока нет интернета. Через 4 секунды остаётся значок: слова закрывали бы кнопки шапки
export function OfflineBanner() {
  const { t } = useSettings();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [online, setOnline] = useState(true);
  const [short, setShort] = useState(false);
  useEffect(() => NetInfo.addEventListener((s) => setOnline(s.isConnected !== false)), []);
  useEffect(() => {
    if (online) return undefined;
    const id = setTimeout(() => setShort(true), 4000);
    return () => {
      clearTimeout(id);
      setShort(false);
    };
  }, [online]);
  if (online) return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: Math.max(8, insets.top), left: 0, right: 0, alignItems: "center", zIndex: 3000 }}>
      <EnterView
        entering={bannerIn}
        exiting={bannerOut}
        accessibilityRole="alert"
        accessibilityLabel={t("status.offlineBanner")}
        style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6, paddingHorizontal: short ? 6 : 12, borderRadius: 999, backgroundColor: c.solid, shadowColor: "#000", shadowOpacity: c.dark ? 0.45 : 0.12, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 8 }}
      >
        <WifiOff color={c.onDark} size={14} />
        {!short && <Text style={{ ...FONT.bold, fontSize: 11, color: c.onDark }}>{t("status.offlineBanner")}</Text>}
      </EnterView>
    </View>
  );
}
