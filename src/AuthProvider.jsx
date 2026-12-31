import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "./auth-context";
import { supabase } from "./supabase";
import { storedUser } from "./stored-session";
import { NEARBY_KEY, stopNearby } from "./nearby-api";

// Вход по почте или кыргызскому номеру одноразовым кодом (OTP); пароль — по желанию.
// Аккаунта нет — Supabase создаёт его при первом верном коде (регистрация без форм),
// профиль в public.profiles создаёт триггер handle_new_user.
// Сессию хранит сам supabase-js (localStorage), она переживает перезапуск.
// Без ключей Supabase enabled=false — профиль показывает гостевой режим.

// { email } | { phone } → тип кода для verifyOtp
const otpType = (id, change) => (id.phone ? (change ? "phone_change" : "sms") : change ? "email_change" : "email");

// Вход через Google / Apple. На сайте — переход к провайдеру и обратно на эту же страницу
// (supabase-js сам подхватит сессию из адреса). Телефон передаёт свой способ (mobile/lib/oauth.js).
async function webOAuth(provider) {
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin + window.location.pathname },
  });
  if (error) throw error;
}

// тот же человек с теми же данными — тот же объект: supabase присылает новый при каждом возврате на вкладку,
// и всё, что зависит от user, перечитывалось бы посреди работы (терялись формы)
const keepSame = (next) => (prev) => (prev && next && JSON.stringify(prev) === JSON.stringify(next) ? prev : next);

const CLEANUP_MS = 3000; // без сети уборка перед выходом не держит человека в аккаунте

// beforeSignOut — что сделать, пока вход ещё есть (сайт: отписать push этого браузера, src/push.js)
export function AuthProvider({ children, oauth = webOAuth, beforeSignOut }) {
  // сразу из сохранённого входа: без сети supabase отвечает полминуты и потом говорит «сессии нет»
  const [user, setUser] = useState(() => (supabase ? storedUser(supabase.auth) : null));
  const [ready, setReady] = useState(false); // вход проверен: user === null теперь значит «не вошёл», а не «ещё не знаем»
  // какие входы через Google / Apple включены в Supabase — выключенные кнопки не показываем
  const [providers, setProviders] = useState({});
  useEffect(() => {
    if (!supabase) return;
    fetch(`${supabase.supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabase.supabaseKey } })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => s?.external && setProviders({ google: !!s.external.google, apple: !!s.external.apple }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!supabase) return;
    // сначала — сохранённая сессия, дальше — все изменения (вход, выход, другая вкладка)
    const apply = (session) => setUser(keepSame(session?.user ?? storedUser(supabase.auth)));
    supabase.auth
      .getSession()
      .then(({ data }) => apply(data.session), () => apply(null))
      .then(() => setReady(true));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") setUser(null);
      else apply(session);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const sendCode = useCallback(async (id) => {
    const { error } = await supabase.auth.signInWithOtp(id);
    if (error) throw error;
  }, []);

  const verifyCode = useCallback(async (id, token) => {
    const { error } = await supabase.auth.verifyOtp({ ...id, token, type: otpType(id) });
    if (error) throw error;
  }, []);

  const signInWithPassword = useCallback(async (id, password) => {
    const { error } = await supabase.auth.signInWithPassword({ ...id, password });
    if (error) throw error;
  }, []);

  // Пароль задаётся уже вошедшим пользователем. Отметка в user_metadata — только для
  // интерфейса («задать» или «сменить»): сам пароль Supabase наружу не отдаёт.
  const setPassword = useCallback(async (password) => {
    const { data, error } = await supabase.auth.updateUser({ password, data: { has_password: true } });
    if (error) throw error;
    if (data?.user) setUser(data.user);
  }, []);

  // Привязать почту или телефон к текущему аккаунту: Supabase шлёт код на новый адрес/номер
  const startLink = useCallback(async (id) => {
    const { error } = await supabase.auth.updateUser(id);
    if (error) throw error;
  }, []);

  const confirmLink = useCallback(async (id, token) => {
    const { data, error } = await supabase.auth.verifyOtp({ ...id, token, type: otpType(id, true) });
    if (error) throw error;
    // свежие email/phone, не дожидаясь события
    const fresh = data?.user ?? (await supabase.auth.getUser()).data.user;
    if (fresh) setUser(fresh);
  }, []);

  const signOut = useCallback(async () => {
    // «туристы рядом» — согласие этого человека: убираем метку, пока сессия ещё жива, и сбрасываем флаг,
    // иначе следующий вошедший на этом устройстве светил бы место без согласия
    try {
      localStorage.removeItem(NEARBY_KEY);
      localStorage.removeItem("osh-tr-history"); // недавние переводы (useTranslator)
    } catch {
      /* хранилище недоступно */
    }
    const cleanup = Promise.allSettled([beforeSignOut?.(), stopNearby()]); // не вышло — не мешаем выходу, метка сама уйдёт через 15 мин
    await Promise.race([cleanup, new Promise((done) => setTimeout(done, CLEANUP_MS))]);
    // local: только это устройство; без сети supabase-js стирает сессию лишь в этом режиме, иначе «выйти» молча не срабатывало
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) console.warn("Выход: сервер не ответил, на устройстве вход стёрт", error);
    setUser(null);
  }, [beforeSignOut]);

  const value = useMemo(
    () => ({
      enabled: !!supabase,
      user,
      ready,
      hasPassword: !!user?.user_metadata?.has_password,
      sendCode,
      verifyCode,
      signInWithPassword,
      setPassword,
      startLink,
      confirmLink,
      signOut,
      signInWithProvider: oauth,
      providers,
    }),
    [user, ready, sendCode, verifyCode, signInWithPassword, setPassword, startLink, confirmLink, signOut, oauth, providers]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
