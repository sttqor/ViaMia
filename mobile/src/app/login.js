import { router } from "expo-router";
import { useSettings } from "../../../src/settings-context";
import { Screen } from "../../lib/Screen";
import { LoginForm } from "../../lib/LoginForm";

// вход или регистрация — как src/Login.jsx; вошли — «готово» и назад
export default function LoginScreen() {
  const { t } = useSettings();
  return (
    <Screen sand title={t("login.title")}>
      <LoginForm onDone={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
    </Screen>
  );
}
