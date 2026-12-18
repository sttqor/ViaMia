import { useEffect, useRef } from "react";
import { Pressable, StyleSheet } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEvent } from "expo";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

const FADE_MS = 900; // как SPLASH_FADE_MS в src/App.jsx
const FADE_EARLY_S = 0.6; // начинаем таять до конца ролика — приложение проступает сквозь логотип

// заставка-ролик со звуком — как Splash в src/App.jsx: тап пропускает, через 7 с — сама уходит;
// выход — слой плавно тает, ролик чуть приближается (свой анимированный стиль, не exiting — см. lib/Enter.js)
export function Splash({ onDone, bg }) {
  const done = useRef(false);
  const fade = useSharedValue(1);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    fade.value = withTiming(0, { duration: FADE_MS, easing: Easing.bezier(0.4, 0, 0.2, 1) }, (ok) => {
      if (ok) runOnJS(onDone)();
    });
  };
  const player = useVideoPlayer(require("../assets/splash.mp4"), (p) => {
    p.muted = false; // ролик со звуком
    p.audioMixingMode = "mixWithOthers"; // музыку в телефоне не глушит
    p.timeUpdateEventInterval = 0.1;
    p.play();
  });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  useEffect(() => {
    const end = player.addListener("playToEnd", finish);
    const time = player.addListener("timeUpdate", ({ currentTime }) => {
      if (player.duration && currentTime >= player.duration - FADE_EARLY_S) finish();
    });
    const safety = setTimeout(finish, 7000);
    return () => (end.remove(), time.remove(), clearTimeout(safety));
  }, [player]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (status === "error") finish();
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const layer = useAnimatedStyle(() => ({ opacity: fade.value }));
  const zoom = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (1 - fade.value) * 0.15 }] }));

  return (
    <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { backgroundColor: bg, zIndex: 3000 }, layer]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={finish}>
        <Animated.View style={[StyleSheet.absoluteFill, zoom]}>
          <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
