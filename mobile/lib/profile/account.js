import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";
import { useStore } from "../store";
import { supabase } from "../supabase";

// Правка профиля: имя и фото сохраняет updateAccount из общего src/useAccountSync.js (через useStore).
export const useAccount = () => useStore().account;

// фото из галереи → квадрат 512 px, JPEG → бакет avatars/<userId>/<время>.jpg → публичная ссылка.
// null — передумал; ошибку бросает наверх
export async function pickAndUploadAvatar(userId) {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
  if (res.canceled) return null;
  const a = res.assets[0];
  const ctx = ImageManipulator.manipulate(a.uri);
  const img = await (a.width > 512 ? ctx.resize({ width: 512 }) : ctx).renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
  const body = await new File(out.uri).arrayBuffer();
  const path = `${userId}/${Date.now()}.jpg`;
  const { error } = await supabase.storage.from("avatars").upload(path, body, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw error;
  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}
