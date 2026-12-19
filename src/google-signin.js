import { supabase } from "./supabase";

// Вход через Google своим окном на сайте (Google Identity Services): страница не уходит на служебный адрес базы
// (…supabase.co в окне Google), заполненная форма брони не теряется, ключи не попадают в адрес.
// ID клиента не секрет — он виден в адресе любого входа; тот же стоит в Supabase → Providers → Google.
const CLIENT_ID = "269852442164-vkro1nf3pv8gc6gt546sc9mfa0j026uv.apps.googleusercontent.com";
const SRC = "https://accounts.google.com/gsi/client";
const LOAD_MS = 6000;

let loading = null;
function loadScript() {
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    const fail = () => {
      loading = null; // следующая попытка загрузит заново
      s.remove();
      reject(new Error("gsi не загрузился"));
    };
    const timer = setTimeout(fail, LOAD_MS);
    s.src = SRC;
    s.async = true;
    s.onload = () => {
      clearTimeout(timer);
      resolve(window.google.accounts.id);
    };
    s.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    document.head.append(s);
  });
  return loading;
}

const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

// Рисует кнопку Google в el. Не получилось (блокировщик, нет сети) — бросает: остаётся вход через переадресацию.
export async function renderGoogleButton(el, { locale, dark, onStart, onDone, onError }) {
  const gsi = await loadScript();
  // Google получает хэш, Supabase — исходную строку и сверяет: чужой токен не подсунуть
  const nonce = crypto.randomUUID();
  const hashed = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce)));
  if (!el.isConnected) return;
  gsi.initialize({
    client_id: CLIENT_ID,
    nonce: hashed,
    callback: async ({ credential }) => {
      onStart();
      const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: credential, nonce });
      if (error) onError(error);
      else onDone();
    },
  });
  el.replaceChildren();
  gsi.renderButton(el, { type: "standard", theme: dark ? "filled_black" : "outline", size: "large", text: "continue_with", shape: "pill", logo_alignment: "center", width: Math.min(320, el.parentElement.clientWidth), locale });
}
