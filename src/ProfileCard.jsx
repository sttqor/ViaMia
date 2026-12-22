import { useState } from "react";
import { Camera, Pencil } from "lucide-react";
import { useSettings } from "./settings-context";
import { CARD_H, CARD_W, PHOTO, cardShapes, editSpots } from "./profile-card.js";

// Карточка профиля «я столько прошёл». Картинка для соцсетей — share-card.js. Фигуры — общие с телефоном (src/profile-card.js).
const FONT = { etno: '"Этно", var(--sans)', num: "var(--sans)", ui: "var(--sans)" };

const place = ([left, top, width, height]) => ({ left: `${left * 100}%`, top: `${top * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` });

// onEdit("photo" | "name") — фото и имя нажимаются; без него (гость) карточка просто картинка
export function ProfileCard({ card, onEdit }) {
  const { t } = useSettings();
  const spots = editSpots(card.name);
  const [broken, setBroken] = useState(null); // фото не загрузилось — остаётся буква
  const shapes = cardShapes({ ...card, photo: card.photo === broken ? null : card.photo });
  const label = [card.name, card.since, ...card.stats.map(([n, word]) => `${n} ${word}`)].filter(Boolean).join(", ");
  return (
    <div className="profile-card">
    <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} role="img" aria-label={label}>
      <clipPath id="profile-photo">
        <circle {...PHOTO} />
      </clipPath>
      {shapes.map(([tag, a], i) => {
        if (tag === "photo") return <image key={i} href={a.href} x={a.cx - a.r} y={a.cy - a.r} width={a.r * 2} height={a.r * 2} preserveAspectRatio="xMidYMid slice" clipPath="url(#profile-photo)" onError={() => setBroken(a.href)} />;
        if (tag === "text") {
          const { value, font, ...rest } = a;
          return <text key={i} {...rest} style={{ fontFamily: FONT[font] }}>{value}</text>;
        }
        const Tag = tag;
        return <Tag key={i} {...a} />;
      })}
    </svg>
      {onEdit && (
        <>
          <button type="button" className="profile-card-photo" style={place(spots.photo)} onClick={() => onEdit("photo")} aria-label={t("profile.photoChange")}>
            <span><Camera size={18} /></span>
          </button>
          <button type="button" className="profile-card-name" style={place(spots.name)} onClick={() => onEdit("name")} aria-label={t("profile.edit")}>
            <Pencil size={16} />
          </button>
        </>
      )}
    </div>
  );
}
