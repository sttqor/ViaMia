import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput } from "react-native";
import Animated, { Keyframe, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { AtSign, Eye, EyeOff, KeyRound, Lock, Phone } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { authErrorKey } from "../../../src/auth-context";
import { formatPhone, looksLikePhone } from "../../../src/phone";
import { EASE_OUT, fadeIn } from "../motion";
import { FONT, H, RADIUS, useColors } from "../theme";

// Общие куски входа и привязки (как src/AuthParts.jsx и Login.jsx)

export const RESEND_S = 60;

// смена шага: новый въезжает сбоку на 24 пункта за 220 мс (SLIDE в src/Login.jsx); dir -1 — слева, 1 — справа
const slides = {};
export function slide(dir) {
  slides[dir] ??= new Keyframe({
    0: { opacity: 0, transform: [{ translateX: 24 * dir }] },
    100: { opacity: 1, transform: [{ translateX: 0 }], easing: EASE_OUT },
  }).duration(220);
  return slides[dir];
}
// «готово»: из 0.9 за 320 мс
export const popIn = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.9 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: EASE_OUT },
}).duration(320);
const iconPop = new Keyframe({ 0: { transform: [{ scale: 0 }] }, 100: { transform: [{ scale: 1 }], easing: EASE_OUT } }).duration(320).delay(100);

// значок шага в кружке; ok — зелёная галочка с «выскоком»
export function StepIcon({ Icon, ok }) {
  const c = useColors();
  return (
    <Animated.View entering={ok ? iconPop : undefined} style={{ alignSelf: "center", width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: ok ? c.successBg : c.accentGlow }}>
      <Icon color={ok ? c.success : c.accent} size={ok ? 30 : 26} strokeWidth={ok ? 3 : 2} />
    </Animated.View>
  );
}

export function Heading({ title, text }) {
  const c = useColors();
  return (
    <>
      <Text style={{ fontFamily: FONT.heavy, fontSize: 22, color: c.ink, textAlign: "center" }}>{title}</Text>
      {text ? <Text style={{ fontFamily: FONT.ui, fontSize: 14, lineHeight: 20, color: c.muted, textAlign: "center" }}>{text}</Text> : null}
    </>
  );
}

export function ErrorNote({ text }) {
  const c = useColors();
  return (
    <Animated.Text entering={fadeIn(200)} accessibilityRole="alert" style={{ fontFamily: FONT.bold, fontSize: 14, color: c.accent, textAlign: "center" }}>
      {text}
    </Animated.Text>
  );
}

export function TextButton({ title, onPress, disabled }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" hitSlop={6} style={({ pressed }) => ({ minHeight: 36, justifyContent: "center", opacity: disabled ? 0.5 : pressed ? 0.6 : 1 })}>
      <Text style={{ fontFamily: FONT.bold, fontSize: 14, color: c.ink, textAlign: "center" }}>{title}</Text>
    </Pressable>
  );
}

// встряска: на каждый новый tick — влево-вправо 350 мс (animate x в CodeStep на сайте)
function useShake(tick) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (!tick) return;
    const d = 70;
    x.set(withSequence(withTiming(-8, { duration: d }), withTiming(8, { duration: d }), withTiming(-5, { duration: d }), withTiming(5, { duration: d }), withTiming(0, { duration: d })));
  }, [tick, x]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
}

// рамка поля (.search): значок слева, ввод, справа — своё
function Box({ Icon, children, right }) {
  const c = useColors();
  return (
    <Animated.View style={{ height: H.btn, borderRadius: RADIUS.btn, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Icon color={c.muted2} size={18} />
      {children}
      {right}
    </Animated.View>
  );
}
const inputStyle = (c) => ({ flex: 1, height: "100%", fontFamily: FONT.ui, fontSize: 16, color: c.ink, padding: 0 });

// «почта или телефон»: цифры сразу оборачиваются в маску +996 (XXX) XX-XX-XX. mode: "any" | "email" | "phone"
export function IdField({ value, onChange, mode = "any", placeholder }) {
  const c = useColors();
  const phoneMode = mode === "phone" || (mode === "any" && looksLikePhone(value));
  const handle = (v) => {
    if (mode === "email") return onChange(v);
    // начали с цифр, а потом пошли буквы — это почта вроде «123abc@…», снимаем маску
    if (mode === "any" && !looksLikePhone(v) && /^\+996 \(/.test(value)) return onChange(v.replace(/^\+996 \(/, "").replace(/[)\s-]/g, ""));
    onChange(mode === "phone" || looksLikePhone(v) ? formatPhone(v) : v);
  };
  return (
    <Box Icon={phoneMode ? Phone : AtSign}>
      <TextInput
        value={value}
        onChangeText={handle}
        placeholder={placeholder}
        placeholderTextColor={c.muted2}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        // привязка номера — цифровая клавиатура; «почта или номер» — клавиатура почты (на ней есть цифры, иначе не набрать почту)
        keyboardType={mode === "phone" ? "phone-pad" : "email-address"}
        autoComplete={mode === "phone" ? "tel" : mode === "email" ? "email" : "username"}
        style={inputStyle(c)}
      />
    </Box>
  );
}

// пароль с кнопкой «показать»
export function PasswordField({ value, onChange, placeholder, autoComplete = "current-password" }) {
  const { t } = useSettings();
  const c = useColors();
  const [show, setShow] = useState(false);
  return (
    <Box
      Icon={Lock}
      right={
        <Pressable onPress={() => setShow((s) => !s)} accessibilityRole="button" accessibilityLabel={t(show ? "login.hide" : "login.show")} hitSlop={8}>
          {show ? <EyeOff color={c.muted2} size={18} /> : <Eye color={c.muted2} size={18} />}
        </Pressable>
      }
    >
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.muted2}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={!show}
        autoComplete={autoComplete}
        style={inputStyle(c)}
      />
    </Box>
  );
}

// шаг «введите код»: шесть цифр проверяются сами, «ещё раз» через 60 с, встряска при ошибке.
// verify(token) и resend() — async, бросают ошибку Supabase.
export function CodeStep({ title, text, verify, resend, onChangeTarget, changeLabel }) {
  const { t } = useSettings();
  const c = useColors();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const [left, setLeft] = useState(RESEND_S);
  const ref = useRef(null);
  const shake = useShake(tick);

  useEffect(() => {
    if (left <= 0) return;
    const id = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [left]);

  const fail = (key) => {
    setError(key);
    setTick((n) => n + 1);
  };
  async function submit(value) {
    setBusy(true);
    setError(null);
    try {
      await verify(value);
    } catch (err) {
      fail(authErrorKey(err, "login.errCode"));
      setCode("");
      setBusy(false);
      setTimeout(() => ref.current?.focus(), 0);
      return;
    }
    setBusy(false);
  }
  const onChange = (raw) => {
    const v = raw.replace(/\D/g, "").slice(0, 6);
    setCode(v);
    if (error) setError(null);
    if (v.length === 6 && !busy) submit(v);
  };
  async function again() {
    setBusy(true);
    setError(null);
    try {
      await resend();
      setLeft(RESEND_S);
      setCode("");
      ref.current?.focus();
    } catch (err) {
      fail(authErrorKey(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <StepIcon Icon={KeyRound} />
      <Heading title={title} text={text} />
      <Animated.View style={shake}>
        <TextInput
          ref={ref}
          value={code}
          onChangeText={onChange}
          editable={!busy}
          autoFocus
          maxLength={6}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          placeholder="••••••"
          placeholderTextColor={c.muted2}
          accessibilityLabel={title}
          style={{ height: 56, borderRadius: RADIUS.btn, borderWidth: 1.5, borderColor: error ? c.accent : c.line, backgroundColor: c.card, fontFamily: FONT.heavy, fontSize: 24, letterSpacing: 8, textAlign: "center", color: c.ink }}
        />
      </Animated.View>
      {error ? <ErrorNote text={t(error)} /> : null}
      {busy ? <Text style={{ fontFamily: FONT.ui, fontSize: 13, color: c.muted, textAlign: "center" }}>{t("login.checking")}</Text> : null}
      <Pressable
        onPress={again}
        disabled={busy || left > 0}
        accessibilityRole="button"
        style={{ height: H.btn, borderRadius: RADIUS.btn, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card, opacity: busy || left > 0 ? 0.5 : 1 }}
      >
        <Text style={{ fontFamily: FONT.heavy, fontSize: 15, color: c.ink }}>{left > 0 ? t("login.resendIn", { s: left }) : t("login.resend")}</Text>
      </Pressable>
      {onChangeTarget ? <TextButton title={changeLabel} onPress={onChangeTarget} /> : null}
    </>
  );
}
