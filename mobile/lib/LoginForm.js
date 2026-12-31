import { useEffect, useRef, useState } from "react";
import { Text } from "react-native";
import { router } from "expo-router";
import { Check, Lock, UserRound } from "lucide-react-native";
import { useSettings } from "../../src/settings-context";
import { authErrorKey, useAuth } from "../../src/auth-context";
import { SMS_READY, prettyPhone, readLoginId, showLoginId } from "../../src/phone";
import { Button } from "./ui";
import { OAuthButtons } from "./OAuthButtons";
import { CodeStep, ErrorNote, Heading, IdField, PasswordField, StepIcon, TextButton, popIn, slide } from "./profile/parts";
import { FONT, useColors } from "./theme";
import { EnterView } from "./Enter";

// Единое окно входа и регистрации (как src/Login.jsx): почта или номер +996 → код → готово;
// по желанию — вход по паролю. Аккаунта нет — создаётся при первом верном коде.
// note — пояснение под формой (например, в брони); onDone — экран входа: после «готово» закрыться.
// Без onDone (форма внутри брони или кабинета) шага «готово» нет: вошёл — окно само сменится.
// why — зачем входить там, где просим (как src/Login.jsx).
export function LoginForm({ note, why, onDone }) {
  const { t } = useSettings();
  const { user, sendCode, verifyCode, signInWithPassword } = useAuth();
  const c = useColors();
  const [step, setStep] = useState("id"); // "id" | "code" | "password" | "done"
  const [raw, setRaw] = useState("");
  const [id, setId] = useState(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // ключ перевода
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  // уже вошли (другой способ, Google) — на экране делать нечего
  const signedElsewhere = !!onDone && !!user && step === "id";

  const finish = () => {
    if (!onDone) return;
    setStep("done");
    timer.current = setTimeout(onDone, 1200);
  };
  const readId = () => {
    const res = readLoginId(raw);
    if (res.error) setError(res.error);
    return res.id || null;
  };
  const run = async (fn, fallback) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(authErrorKey(err, fallback));
    } finally {
      setBusy(false);
    }
  };
  const submitId = () => {
    const next = readId();
    if (next)
      run(async () => {
        await sendCode(next);
        setId(next);
        setStep("code");
      });
  };
  const toPassword = () => {
    const next = readId();
    if (!next) return;
    setError(null);
    setId(next);
    setPassword("");
    setStep("password");
  };
  const submitPassword = () =>
    password &&
    run(async () => {
      await signInWithPassword(id, password);
      finish();
    }, "login.errPassword");
  const codeInstead = () =>
    run(async () => {
      await sendCode(id);
      setStep("code");
    });
  const backToId = () => {
    setStep("id");
    setError(null);
  };

  const target = showLoginId(id);
  const who = user?.email || prettyPhone(user?.phone);
  const box = { gap: 12, width: "100%", maxWidth: 320, alignSelf: "center", paddingTop: 16 };
  const small = { ...FONT.ui, fontSize: 11, lineHeight: 16.5, color: c.muted, textAlign: "center", maxWidth: 300, alignSelf: "center", marginTop: 2 };

  if (step === "done" || signedElsewhere)
    return (
      <EnterView key="done" entering={popIn} style={[box, { paddingVertical: 16 }]}>
        <StepIcon Icon={Check} ok />
        <Heading title={t("login.done")} text={who} />
        {signedElsewhere ? <Button title={t("common.back")} onPress={onDone} /> : null}
      </EnterView>
    );

  if (step === "code")
    return (
      <EnterView key="code" entering={slide(1)} style={box}>
        <CodeStep
          title={t("login.codeTitle")}
          text={t(id?.phone ? "login.codeTextPhone" : "login.codeTextEmail", { target })}
          verify={async (token) => {
            await verifyCode(id, token);
            finish();
          }}
          resend={() => sendCode(id)}
          onChangeTarget={backToId}
          changeLabel={t("login.changeId")}
        />
      </EnterView>
    );

  if (step === "password")
    return (
      <EnterView key="password" entering={slide(1)} style={box}>
        <StepIcon Icon={Lock} />
        <Heading title={t("login.passwordTitle")} text={`${target} · ${t("login.passwordText")}`} />
        <PasswordField
          value={password}
          placeholder={t("login.password")}
          onChange={(v) => {
            setPassword(v);
            if (error) setError(null);
          }}
        />
        {error ? <ErrorNote text={t(error)} /> : null}
        <Button title={t(busy ? "login.checking" : "login.signIn")} onPress={submitPassword} disabled={busy || !password} />
        <TextButton title={t("login.withCode")} onPress={codeInstead} disabled={busy} />
        <TextButton title={t("login.changeId")} onPress={backToId} />
      </EnterView>
    );

  return (
    <EnterView key="id" entering={slide(-1)} style={box}>
      <StepIcon Icon={UserRound} />
      <Heading title={t(why ? `login.why.${why}` : "login.heroTitle")} text={t(SMS_READY ? "login.heroText" : "login.heroEmail")} />
      <OAuthButtons onError={(key) => setError(key)} />
      <IdField
        value={raw}
        placeholder={t(SMS_READY ? "login.idPlaceholder" : "login.emailPlaceholder")}
        onChange={(v) => {
          setRaw(v);
          if (error) setError(null);
        }}
      />
      {error ? <ErrorNote text={t(error)} /> : null}
      <Button title={t(busy ? "login.sending" : "login.send")} onPress={submitId} disabled={busy || !raw.trim()} />
      <TextButton title={t("login.withPassword")} onPress={toPassword} disabled={busy || !raw.trim()} />
      <Text style={small}>{note || t("login.note")}</Text>
      <Text style={[small, { marginTop: 8 }]}>
        {t("login.agree")} <DocLink kind="terms" /> · <DocLink kind="privacy" />
      </Text>
    </EnterView>
  );
}

function DocLink({ kind }) {
  const { t } = useSettings();
  return (
    <Text accessibilityRole="link" onPress={() => router.push(`/privacy?kind=${kind}`)} style={{ ...FONT.bold, textDecorationLine: "underline" }}>
      {t(`profile.${kind}`)}
    </Text>
  );
}
