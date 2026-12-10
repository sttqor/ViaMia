import { useState } from "react";
import { Text, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import Svg, { G, Path } from "react-native-svg";
import { EASE_OUT, fadeIn, fadeOut } from "../motion";
import { FONT, useColors } from "../theme";
import { EnterView } from "../Enter";

// плавно раскрывается и убирается (Reveal в src/components/ui.jsx); соседям ниже — Slide, чтобы не прыгали
export function Reveal({ show, children }) {
  return show ? (
    <EnterView entering={fadeIn(250)} exiting={fadeOut(200)} layout={LinearTransition.duration(250).easing(EASE_OUT)}>
      {children}
    </EnterView>
  ) : null;
}

export function Slide({ style, children }) {
  return <Animated.View layout={LinearTransition.duration(250).easing(EASE_OUT)} style={style}>{children}</Animated.View>;
}

// .form-error
export function FormError({ children }) {
  const c = useColors();
  return (
    <View accessibilityRole="alert" style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.accentGlow }}>
      <Text style={{ ...FONT.bold, fontSize: 14, color: c.accentDark }}>{children}</Text>
    </View>
  );
}

// полоска-орнамент «кочкор мүйүз» (public/ornament-band.svg, .orn-band): плитка 32×12, цвет — золото
const TILE = "M0 6C4 0 10 0 10 5C10 8 6 8 6 6M32 6C28 0 22 0 22 5C22 8 26 8 26 6M10 5C12 11 20 11 22 5";
export function OrnBand({ style }) {
  const c = useColors();
  const [w, setW] = useState(0);
  const tiles = Math.ceil(w / 32);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ height: 12, overflow: "hidden", opacity: 0.7 }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {w > 0 && (
        <Svg width={w} height={12} viewBox={`0 0 ${w} 12`}>
          {Array.from({ length: tiles }, (_, i) => (
            <G key={i} x={i * 32}>
              <Path d={TILE} fill="none" stroke={c.gold} strokeWidth={1.4} strokeLinecap="round" />
            </G>
          ))}
        </Svg>
      )}
    </View>
  );
}
