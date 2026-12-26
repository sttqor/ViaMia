// Человек из сохранённого входа, без обращения к серверу. Нет сети — supabase отвечает «сессии нет», хотя сам
// её хранит; настоящий выход и отозванный вход запись стирают. Так «нет сети» не путается с «вышел».
export function storedUser(auth, storage = globalThis.localStorage) {
  try {
    const user = JSON.parse(storage.getItem(auth.storageKey) || "null")?.user;
    return user?.id ? user : null;
  } catch {
    return null;
  }
}
