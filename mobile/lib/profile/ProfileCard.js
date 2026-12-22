import { useEffect, useRef, useState } from "react";
import { PixelRatio, Platform, View } from "react-native";
import Svg, { Circle, ClipPath, Defs, Image as SvgImage, Path, Rect, Text as SvgText } from "react-native-svg";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Camera, Pencil } from "lucide-react-native";
import { CARD_H, CARD_W, STORY, STORY_BOX, cardShapes, editSpots, storyShapes } from "../../../src/profile-card";
import { useSettings } from "../../../src/settings-context";
import { PressScale } from "../ui";
import { useColors } from "../theme";

// Карточка профиля «я столько прошёл» и её картинка для соцсетей — как src/ProfileCard.jsx и src/share-card.js на сайте.
// android снимает в пикселях любого размера; ios — в точках и ровно по размеру холста на экране, поэтому холст — в натуральную величину
const POINTS = { width: Math.round(STORY.w / PixelRatio.get()), height: Math.round(STORY.h / PixelRatio.get()) };
const TAGS = { rect: Rect, circle: Circle, path: Path };
const FONT = { etno: { fontFamily: "Etno" }, num: { fontFamily: "EtnoDigits800", fontWeight: undefined }, ui: {} };

const Shapes = ({ shapes, id }) =>
  shapes.map(([tag, a], i) => {
    if (tag === "photo")
      return [
        <Defs key="defs">
          <ClipPath id={id}>
            <Circle cx={a.cx} cy={a.cy} r={a.r} />
          </ClipPath>
        </Defs>,
        <SvgImage key="photo" href={a.href} x={a.cx - a.r} y={a.cy - a.r} width={a.r * 2} height={a.r * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} />,
      ];
    if (tag === "text") {
      const { value, font, ...rest } = a;
      return <SvgText key={i} {...rest} {...FONT[font]}>{value}</SvgText>;
    }
    const El = TAGS[tag];
    return <El key={i} {...a} />;
  });

const place = ([left, top, width, height]) => ({ position: "absolute", left: `${left * 100}%`, top: `${top * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` });

// onEdit("photo" | "name") — фото и имя нажимаются; без него (гость) карточка просто картинка
export function ProfileCard({ card, onEdit }) {
  const { t } = useSettings();
  const c = useColors();
  const spots = editSpots(card.name);
  const label = [card.name, card.since, ...card.stats.map(([n, word]) => `${n} ${word}`)].filter(Boolean).join(", ");
  return (
    <View style={{ width: "100%", maxWidth: 420, alignSelf: "center", aspectRatio: CARD_W / CARD_H }}>
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: "100%", height: "100%" }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${CARD_W} ${CARD_H}`}>
          <Shapes shapes={cardShapes(card)} id="card-photo" />
        </Svg>
      </View>
      {onEdit && (
        <>
          <PressScale onPress={() => onEdit("photo")} accessibilityRole="button" accessibilityLabel={t("profile.photoChange")} style={place(spots.photo)}>
            <View style={{ position: "absolute", right: "2%", bottom: "2%", width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: c.indigo, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
              <Camera color="#fff" size={18} />
            </View>
          </PressScale>
          <PressScale onPress={() => onEdit("name")} accessibilityRole="button" accessibilityLabel={t("profile.edit")} style={[place(spots.name), { alignItems: "flex-end", justifyContent: "center", paddingRight: 10 }]}>
            <Pencil color="#fff" size={16} opacity={0.75} />
          </PressScale>
        </>
      )}
    </View>
  );
}

// фото для картинки держим внутри неё (data:), чтобы снимок не ждал сети
async function photoData(url) {
  const file = new File(Paths.cache, `card-photo-${Date.now()}`);
  try {
    await File.downloadFileAsync(url, file);
    return `data:image/jpeg;base64,${await file.base64()}`;
  } finally {
    if (file.exists) file.delete();
  }
}

// story — невидимый холст, его надо поставить на экран; share() снимает с него картинку и открывает системное окно
export function useShareCard(card) {
  const ref = useRef(null);
  const [sharing, setSharing] = useState(false);
  const [photo, setPhoto] = useState({ url: null, data: null });
  useEffect(() => {
    if (!card.photo) return;
    let off = false;
    photoData(card.photo)
      .then((data) => !off && setPhoto({ url: card.photo, data }))
      .catch(() => {}); // нет сети — на картинке будет буква вместо фото
    return () => {
      off = true;
    };
  }, [card.photo]);

  const share = async () => {
    setSharing(true);
    try {
      const size = Platform.OS === "ios" ? POINTS : { width: STORY.w, height: STORY.h };
      const png = await new Promise((resolve) => ref.current.toDataURL(resolve, size));
      if (!png) throw new Error("toDataURL");
      const file = new File(Paths.cache, "viamia.png");
      file.write(png.replace(/\s/g, ""), { encoding: "base64" });
      await Sharing.shareAsync(file.uri, { mimeType: "image/png", UTI: "public.png" });
    } finally {
      setSharing(false);
    }
  };

  const story = (
    <View pointerEvents="none" collapsable={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ position: "absolute", left: -2000, top: 0 }}>
      <Svg ref={ref} {...POINTS} viewBox={STORY_BOX.join(" ")}>
        <Shapes shapes={storyShapes({ ...card, photo: photo.url === card.photo ? photo.data : null })} id="story-photo" />
      </Svg>
    </View>
  );
  return { share, sharing, story };
}
