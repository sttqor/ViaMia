import { useState } from "react";
import { CARD_H, CARD_W, cardShapes } from "./profile-card.js";

// Карточка профиля «я столько прошёл». Картинка для соцсетей — share-card.js. Фигуры — общие с телефоном (src/profile-card.js).
const FONT = { etno: '"Этно", var(--sans)', num: "var(--sans)", ui: "var(--sans)" };

export function ProfileCard({ card }) {
  const [broken, setBroken] = useState(null); // фото не загрузилось — остаётся буква
  const shapes = cardShapes({ ...card, photo: card.photo === broken ? null : card.photo });
  const label = [card.name, card.since, ...card.stats.map(([n, word]) => `${n} ${word}`)].filter(Boolean).join(", ");
  return (
    <svg className="profile-card" viewBox={`0 0 ${CARD_W} ${CARD_H}`} role="img" aria-label={label}>
      <clipPath id="profile-photo">
        <circle cx={CARD_W / 2} cy="128" r="62" />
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
  );
}
