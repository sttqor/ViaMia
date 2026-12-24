import { useRef, useState } from "react";
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { X } from "lucide-react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSettings } from "../../../src/settings-context";
import { FONT, useColors } from "../theme";

const SHADE = ["rgba(11,14,20,0.4)", "rgba(11,14,20,0)", "rgba(11,14,20,0)", "rgba(11,14,20,0.9)"]; // как .tour-hero::after на сайте
const BAR = 90; // место под капсулу с ценой, пока фото на весь экран
const pageAt = (e) => Math.round(e.nativeEvent.contentOffset.x / (e.nativeEvent.layoutMeasurement.width || 1));

function Dots({ n, at }) {
  const c = useColors();
  if (n < 2) return null;
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {Array.from({ length: n }, (_, i) => <View key={i} style={{ width: i === at ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: c.onDark, opacity: i === at ? 1 : 0.5 }} />)}
    </View>
  );
}

// Фото лежит в настоящем размере «на весь экран» и уменьшается масштабом, пока закрывает видимую часть:
// размеры не меняются на каждом кадре, поэтому прокрутка не дёргается.
function Photo({ src, y, width, height, travel, label, onPress }) {
  const [ratio, setRatio] = useState(4 / 3);
  const w = Math.max(width, height * ratio);
  const h = Math.max(height, width / ratio);
  const style = useAnimatedStyle(() => {
    const seen = height - Math.min(Math.max(y.value, 0), travel);
    return { transform: [{ scale: Math.max(width / w, seen / h) }] };
  });
  return (
    <Pressable onPress={onPress} accessibilityRole="imagebutton" accessibilityLabel={label} style={{ width, height, overflow: "hidden" }}>
      <Animated.View style={[{ position: "absolute", width: w, height: h, left: (width - w) / 2, top: (height - h) / 2 }, style]}>
        <Image source={src} style={StyleSheet.absoluteFill} contentFit="cover" onLoad={(e) => e.source?.height > 0 && setRatio(e.source.width / e.source.height)} />
      </Animated.View>
    </Pressable>
  );
}

// фото во весь экран: счётчик, крестик, листание, точки
function PhotoViewer({ photos, start, width, height, onClose }) {
  const { t } = useSettings();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState(start);
  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => onClose(at)}>
      <View style={{ flex: 1, backgroundColor: "#07090d" }}>
        <FlatList
          data={photos}
          keyExtractor={(src) => src}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={start}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          scrollEventThrottle={32}
          onScroll={(e) => setAt(pageAt(e))}
          renderItem={({ item }) => <Image source={item} style={{ width, height }} contentFit="contain" />}
        />
        <Text accessibilityLiveRegion="polite" style={{ position: "absolute", top: insets.top + 12, left: 70, right: 70, lineHeight: 44, textAlign: "center", ...FONT.heavy, fontSize: 16, color: c.onDark }}>{`${at + 1} / ${photos.length}`}</Text>
        <Pressable onPress={() => onClose(at)} accessibilityRole="button" accessibilityLabel={t("photo.close")} style={({ pressed }) => ({ position: "absolute", top: insets.top + 12, right: 12, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)", opacity: pressed ? 0.7 : 1 })}>
          <X color={c.onDark} size={22} />
        </Pressable>
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 28, alignItems: "center" }}><Dots n={photos.length} at={at} /></View>
      </View>
    </Modal>
  );
}

// Фото тура на весь экран: при прокрутке сжимается в шапку (как src/views/TourHero.jsx).
// Стоит первым внутри вертикальной прокрутки. Первые travel пикселей блок уезжает вместе с текстом, а его содержимое
// держится у верха экрана — низ фото и текст движутся одним куском; дальше блок прилипает целиком.
export function TourHero({ y, width, height, min, photos, title, facts }) {
  const { t } = useSettings();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState(0);
  const [viewer, setViewer] = useState(null); // номер открытого фото
  const track = useRef(null);
  const travel = height - min;
  const lift = BAR + insets.bottom;

  const box = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.max(0, y.value - travel) }],
    borderBottomLeftRadius: 28 * Math.min(1, Math.max(0, y.value / travel)),
    borderBottomRightRadius: 28 * Math.min(1, Math.max(0, y.value / travel)),
  }));
  // середина фото — в середине видимой части
  const inner = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(Math.max(y.value, 0), travel) / 2 }] }));
  const cap = useAnimatedStyle(() => ({ transform: [{ translateY: -lift * (1 - Math.min(1, Math.max(0, y.value / travel))) }] }));
  const name = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.32 * Math.min(1, Math.max(0, y.value / travel)) }] }));
  const shade = useAnimatedStyle(() => {
    const k = Math.min(Math.max(y.value, 0), travel);
    return { transform: [{ translateY: k / 2 }, { scaleY: (height - k) / height }] };
  });

  return (
    <Animated.View style={[{ height, zIndex: 2, overflow: "hidden", backgroundColor: c.indigo }, box]}>
      <Animated.View style={[{ height }, inner]}>
        <ScrollView ref={track} horizontal pagingEnabled nestedScrollEnabled scrollEnabled={photos.length > 1} showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => setAt(pageAt(e))}>
          {photos.map((src, i) => (
            <Photo key={src} src={src} y={y} width={width} height={height} travel={travel} label={t("photo.open", { n: i + 1, total: photos.length })} onPress={() => setViewer(i)} />
          ))}
        </ScrollView>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, shade]}>
        <LinearGradient colors={SHADE} locations={[0, 0.3, 0.4, 0.88]} style={{ flex: 1 }} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 24, right: 24, bottom: 18 }, cap]}>
        <Animated.Text accessibilityRole="header" style={[{ ...FONT.display, fontSize: 34, lineHeight: 39, letterSpacing: -0.6, color: c.onDark, transformOrigin: "left bottom" }, name]}>{title}</Animated.Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 8 }}>
          <Text numberOfLines={1} style={{ flexShrink: 1, ...FONT.ui, fontSize: 14, color: c.onDark }}>{facts}</Text>
          <Dots n={photos.length} at={at} />
        </View>
      </Animated.View>
      {viewer != null && (
        <PhotoViewer
          photos={photos}
          start={viewer}
          width={width}
          height={height}
          onClose={(i) => {
            setViewer(null);
            track.current?.scrollTo({ x: i * width, animated: false });
          }}
        />
      )}
    </Animated.View>
  );
}
