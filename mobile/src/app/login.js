import { router, useLocalSearchParams } from "expo-router";
import { useSettings } from "../../../src/settings-context";
import { Screen } from "../../lib/Screen";
import { LoginForm } from "../../lib/LoginForm";

// вход или регистрация — как src/Login.jsx; вошли — «готово» и назад
export default function LoginScreen() {
  const { t } = useSettings();
  const { why } = useLocalSearchParams();
  return (
    <Screen sand title={t("login.title")}>
      <LoginForm why={why} onDone={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
    </Screen>
  );
}
