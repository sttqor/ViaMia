import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { Camera, Image as ImageIcon, Trash2, User } from "lucide-react-native";
import { useSettings } from "../../../src/settings-context";
import { useAuth } from "../../../src/auth-context";
import { avatarPath, clearAvatars } from "../../../src/api";
import { Screen } from "../../lib/Screen";
import { Button, PressScale } from "../../lib/ui";
import { ErrorNote } from "../../lib/profile/parts";
import { pickAndUploadAvatar, useAccount } from "../../lib/profile/account";
import { useStore } from "../../lib/store";
import { FONT, H, RADIUS, useColors } from "../../lib/theme";

// Изменить профиль: фото и имя с фамилией (то же имя подставляется в бронь) — как src/views/ProfileEdit.jsx
export default function ProfileEditScreen() {
  const { t } = useSettings();
  const { user } = useAuth();
  const account = useAccount();
  const { updateAccount } = useStore();
  const c = useColors();
  const { focus } = useLocalSearchParams();
  const [name, setName] = useState(account?.name || "");
  const [avatar, setAvatar] = useState(account?.avatar || "");
  const [busy, setBusy] = useState(null); // null | "photo" | "save"
  const [error, setError] = useState(null);

  // не вошёл — править нечего
  useEffect(() => {
    if (!user) router.back();
  }, [user]);

  // ушли без сохранения — загруженное фото не нужно, остаётся только сохранённое
  const saved = useRef(false);
  const before = account?.avatar;
  const uid = user?.id;
  useEffect(
    () => () => {
      if (!saved.current && uid) clearAvatars(uid, avatarPath(before)).catch(() => {});
    },
    [uid, before]
  );

  async function pick(source) {
    if (!user || busy) return;
    setBusy("photo");
    setError(null);
    try {
      const url = await pickAndUploadAvatar(user.id, source);
      if (url) setAvatar(url);
    } catch (err) {
      console.warn("Фото профиля не загрузилось", err);
      setError(err?.message === "camera-denied" ? "profile.errCamera" : "profile.errPhoto");
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    const n = name.trim().replace(/\s+/g, " ");
    if (n.length < 2) return setError("profile.errName");
    setBusy("save");
    setError(null);
    try {
      await updateAccount({ name: n, avatar });
      saved.current = true;
      router.back();
    } catch (err) {
      console.warn("Профиль не сохранился", err);
      setError("profile.errSave");
      setBusy(null);
    }
  }

  const pill = { height: H.chip, paddingHorizontal: 14, borderRadius: RADIUS.chip, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, opacity: busy ? 0.5 : 1 };
  const pillText = { ...FONT.bold, fontSize: 13, color: c.ink };
  return (
    <Screen title={t("profile.edit")}>
      <View style={{ alignItems: "center", gap: 12, paddingTop: 8 }}>
        <PressScale onPress={() => pick("library")} disabled={!!busy} accessibilityRole="button" accessibilityLabel={t("profile.photoChange")} style={{ width: 96, height: 96 }}>
          <View style={{ width: 96, height: 96, borderRadius: 48, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: c.accentGlow }}>
            {avatar ? <Image source={avatar} style={{ width: 96, height: 96 }} contentFit="cover" transition={200} /> : <User color={c.accent} size={40} />}
          </View>
          <View style={{ position: "absolute", right: 0, bottom: 0, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.accent, borderWidth: 2, borderColor: c.bg }}>
            <Camera color={c.onDark} size={16} />
          </View>
        </PressScale>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
          <Pressable onPress={() => pick("library")} disabled={!!busy} accessibilityRole="button" style={pill}>
            <ImageIcon color={c.ink} size={14} />
            <Text style={pillText}>{t(busy === "photo" ? "profile.photoLoading" : "profile.photoGallery")}</Text>
          </Pressable>
          <Pressable onPress={() => pick("camera")} disabled={!!busy} accessibilityRole="button" style={pill}>
            <Camera color={c.ink} size={14} />
            <Text style={pillText}>{t("profile.photoCamera")}</Text>
          </Pressable>
          {avatar ? (
            <Pressable onPress={() => setAvatar("")} disabled={!!busy} accessibilityRole="button" style={pill}>
              <Trash2 color={c.ink} size={14} />
              <Text style={pillText}>{t("profile.photoRemove")}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={{ ...FONT.heavy, fontSize: 13, color: c.ink }}>{t("profile.name")}</Text>
        <View style={{ height: H.btn, borderRadius: RADIUS.btn, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <User color={c.muted2} size={18} />
          <TextInput
            value={name}
            autoFocus={focus === "name"}
            onChangeText={(v) => {
              setName(v);
              if (error) setError(null);
            }}
            placeholder={t("profile.namePh")}
            placeholderTextColor={c.muted2}
            autoComplete="name"
            textContentType="name"
            maxLength={80}
            style={{ flex: 1, height: "100%", padding: 0, ...FONT.ui, fontSize: 16, color: c.ink }}
          />
        </View>
        <Text style={{ ...FONT.ui, fontSize: 12, lineHeight: 17, color: c.muted }}>{t("profile.nameNote")}</Text>
      </View>

      {error ? <ErrorNote text={t(error)} /> : null}
      <Button title={t(busy === "save" ? "profile.saving" : "profile.save")} onPress={save} disabled={!!busy} />
    </Screen>
  );
}
