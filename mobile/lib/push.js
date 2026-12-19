// Push в приложении: системные уведомления android (FCM) и iphone (APNs) — как у любого приложения.
// Токен телефона уходит в базу (native_push_tokens, playbooks/booking-notifications/toolbox/05-native-push.sql),
// шлёт supabase/functions/push-send по событиям брони. Сайт — свой push (src/push.js).
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { supabase } from "./supabase";
import { BASE_LANG, translate } from "../../src/i18n";
import { C_TOUR as ACCENT } from "../../src/mapStyle"; // терракота — общий цвет акцента

const CHANNEL = "bookings"; // = channel_id в push-send (android)

// приложение открыто — показываем уведомление так же, как в фоне
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// канал android называется как переключатель в профиле, на языке приложения; язык сменился — имя обновится
let channelReady = null;
let channelLang = null;
function ensureChannel(lang = channelLang || BASE_LANG) {
  if (Platform.OS !== "android") return Promise.resolve();
  if (channelReady && lang === channelLang) return channelReady;
  channelLang = lang;
  channelReady = Notifications.setNotificationChannelAsync(CHANNEL, {
    name: translate(lang, "profile.notifs"),
    importance: Notifications.AndroidImportance.HIGH,
    sound: "default",
    vibrationPattern: [0, 250, 150, 250],
    lightColor: ACCENT,
  }).catch(() => (channelReady = null));
  return channelReady;
}

// "granted" | "denied" | "undetermined"
export async function pushPermission() {
  try {
    const p = await Notifications.getPermissionsAsync();
    return p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL ? "granted" : p.canAskAgain ? "undetermined" : "denied";
  } catch {
    return "denied";
  }
}

// спросить разрешение (только по нажатию на переключатель)
export async function askPushPermission(lang) {
  await ensureChannel(lang); // android 13+: канал до запроса, иначе система не покажет диалог
  try {
    const p = await Notifications.requestPermissionsAsync();
    return p.granted ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

let lastToken = null;

// записать токен этого телефона на текущий аккаунт (повтор только обновит язык)
export async function subscribePush(lang) {
  if (!supabase || (await pushPermission()) !== "granted") return false;
  await ensureChannel(lang);
  const { data: token } = await Notifications.getDevicePushTokenAsync();
  if (!token || typeof token !== "string") return false;
  const { error } = await supabase.rpc("save_native_push", { p_token: token, p_platform: Platform.OS, p_lang: lang });
  if (error) throw error;
  lastToken = token;
  return true;
}

// перед выходом: убрать токен из аккаунта (пока вход ещё есть)
export async function unsubscribePush() {
  if (!supabase) return;
  let token = lastToken;
  if (!token) {
    try {
      token = (await Notifications.getDevicePushTokenAsync()).data;
    } catch {
      return; // токена нет — убирать нечего
    }
  }
  // у запроса supabase нет .catch — только then
  await supabase.rpc("drop_native_push", { p_token: token }).then(() => {}, () => {});
  lastToken = null;
}

// токен сменился (переустановка сервисов, восстановление) — перезаписать
export function onTokenChange(cb) {
  const sub = Notifications.addPushTokenListener(() => cb());
  return () => sub.remove();
}

// адрес из нажатого уведомления: android — data, iphone — ключи в самом payload APNs
export function urlFromResponse(response) {
  const req = response?.notification?.request;
  const url = req?.content?.data?.url ?? req?.trigger?.payload?.url;
  return typeof url === "string" ? url : null;
}

// "/?ticket=КОД" → код билета
export function ticketFromUrl(url) {
  const m = /[?&]ticket=([^&#]+)/.exec(url || "");
  return m ? decodeURIComponent(m[1]) : null;
}
