import { useEffect, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { AtSign, Check, Lock, Phone } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { authErrorKey, useAuth } from "../../../src/auth-context";
import { readLoginId, showLoginId } from "../../../src/phone";
import { Screen } from "../../lib/Screen";
import { Button } from "../../lib/ui";
import { CodeStep, ErrorNote, Heading, IdField, PasswordField, StepIcon, popIn, slide } from "../../lib/profile/parts";
import { EnterView } from "../../lib/Enter";

const MIN_PASSWORD = 8;
const ICONS = { email: AtSign, phone: Phone, password: Lock };

// привязать почту / телефон или задать пароль — LinkScreen из src/AccountMethods.jsx. mode — в адресе: /account?mode=email
export default function AccountScreen() {
  const { t } = useSettings();
  const { startLink, confirmLink, setPassword, user } = useAuth();
  const params = useLocalSearchParams();
  const mode = ICONS[params.mode] ? params.mode : "password";
  const [step, setStep] = useState("form"); // "form" | "code" | "done"
  const [raw, setRaw] = useState("");
  const [id, setId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!user) router.back(); // вышел — привязывать некуда
  }, [user]);

  const finish = () => {
    setStep("done");
    timer.current = setTimeout(() => router.back(), 1200);
  };

  async function submit() {
    setError(null);
    if (mode === "password") {
      if (raw.length < MIN_PASSWORD) return setError("login.errWeak");
      setBusy(true);
      try {
        await setPassword(raw);
        finish();
      } catch (err) {
        setError(authErrorKey(err, "login.errNetwork"));
      } finally {
        setBusy(false);
      }
      return;
    }
    const res = readLoginId(raw, mode);
    if (res.error) return setError(res.error);
    setBusy(true);
    try {
      await startLink(res.id);
      setId(res.id);
      setStep("code");
    } catch (err) {
      setError(authErrorKey(err));
    } finally {
      setBusy(false);
    }
  }

  const title = t(`link.${mode}Title`);
  const box = { gap: 12, width: "100%", maxWidth: 320, alignSelf: "center", paddingTop: 16 };
  const onChange = (v) => {
    setRaw(v);
    if (error) setError(null);
  };

  return (
    <Screen sand title={title}>
      {step === "done" ? (
        <EnterView key="done" entering={popIn} style={[box, { paddingVertical: 16 }]}>
          <StepIcon Icon={Check} ok />
          <Heading title={t("link.done")} text={id ? showLoginId(id) : null} />
        </EnterView>
      ) : step === "form" ? (
        <EnterView key="form" entering={slide(-1)} style={box}>
          <StepIcon Icon={ICONS[mode]} />
          <Heading title={title} text={t(`link.${mode}Text`)} />
          {mode === "password" ? (
            <PasswordField value={raw} autoComplete="new-password" placeholder={t("link.newPassword")} onChange={onChange} />
          ) : (
            <IdField mode={mode} value={raw} placeholder={mode === "phone" ? "+996 (700) 12-34-56" : t("methods.email")} onChange={onChange} />
          )}
          {error ? <ErrorNote text={t(error)} /> : null}
          <Button
            title={t(busy ? (mode === "password" ? "link.saving" : "login.sending") : mode === "password" ? "link.save" : "login.send")}
            onPress={submit}
            disabled={busy || !raw.trim()}
          />
        </EnterView>
      ) : (
        <EnterView key="code" entering={slide(1)} style={box}>
          <CodeStep
            title={t("login.codeTitle")}
            text={t(id?.phone ? "login.codeTextPhone" : "login.codeTextEmail", { target: showLoginId(id) })}
            verify={async (token) => {
              await confirmLink(id, token);
              finish();
            }}
            resend={() => startLink(id)}
            onChangeTarget={() => {
              setStep("form");
              setError(null);
            }}
            changeLabel={t("login.changeId")}
          />
        </EnterView>
      )}
    </Screen>
  );
}
