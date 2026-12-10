import { useEffect, useState } from "react";
import { Dimensions, Platform, StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

// Анимации появления (entering) на android reanimated 4.7.1 (закреплён expo sdk 58) на части устройств
// застревали на opacity 0: белая панель без значков, пропадающие карточки. Здесь та же самая анимация
// (FadeIn…, SlideIn…, ZoomIn, Keyframe или своя worklet-функция) проигрывается обычным анимированным стилем,
// мимо нативного механизма layout-анимаций; вид и тайминги те же. На ios — родной entering.
// shortcut: только opacity / translateX / translateY / scale (других в приложении нет); вернуть Animated.View — когда expo возьмёт reanimated 4.8+.

const CH = ["opacity", "translateX", "translateY", "scale"];
const ORIGIN = { originX: "translateX", originY: "translateY" };
const REST = { opacity: 1, translateX: 0, translateY: 0, scale: 1 };

// начальные значения и анимации каналов из описания entering
export function plan(entering) {
  const fn = typeof entering.build === "function" ? entering.build() : entering;
  const { width, height } = Dimensions.get("window");
  const zero = { targetOriginX: 0, targetOriginY: 0, targetWidth: 0, targetHeight: 0, targetGlobalOriginX: 0, targetGlobalOriginY: 0 };
  const r = fn({ ...zero, windowWidth: width, windowHeight: height }) || {};
  const init = r.initialValues || {};
  const anim = r.animations || {};
  const from = {};
  const to = {};
  for (const k of ["opacity", "originX", "originY"]) {
    const ch = ORIGIN[k] || k;
    if (init[k] !== undefined) from[ch] = init[k];
    if (anim[k] !== undefined) to[ch] = anim[k];
  }
  for (const item of init.transform || []) Object.assign(from, item);
  for (const item of anim.transform || []) Object.assign(to, item);
  const has = Object.fromEntries(CH.map((k) => [k, k in from || k in to]));
  return { from, to, has };
}

function AndroidEnter({ Comp, entering, style, ...rest }) {
  const [p] = useState(() => plan(entering));
  const o = useSharedValue(p.from.opacity ?? REST.opacity);
  const tx = useSharedValue(p.from.translateX ?? REST.translateX);
  const ty = useSharedValue(p.from.translateY ?? REST.translateY);
  const s = useSharedValue(p.from.scale ?? REST.scale);
  useEffect(() => {
    const sv = { opacity: o, translateX: tx, translateY: ty, scale: s };
    for (const k of CH) if (p.to[k] !== undefined) sv[k].set(p.to[k]);
  }, [p, o, tx, ty, s]);
  const has = p.has;
  // свой transform из style (статичный) сохраняем, анимированные сдвиги — после него
  const base = StyleSheet.flatten(style)?.transform || [];
  const a = useAnimatedStyle(() => {
    const out = has.opacity ? { opacity: o.value } : {};
    const t = [];
    if (has.translateX) t.push({ translateX: tx.value });
    if (has.translateY) t.push({ translateY: ty.value });
    if (has.scale) t.push({ scale: s.value });
    if (t.length) out.transform = [...base, ...t];
    return out;
  });
  return <Comp {...rest} style={[style, a]} />;
}

const make = (Comp) =>
  function Enter({ entering, ...props }) {
    if (Platform.OS !== "android" || !entering) return <Comp entering={entering} {...props} />;
    return <AndroidEnter Comp={Comp} entering={entering} {...props} />;
  };

export const EnterView = make(Animated.View);
export const EnterText = make(Animated.Text);
