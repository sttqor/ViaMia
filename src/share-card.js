// Картинка карточки профиля для соцсетей: рисуем на холсте те же фигуры, что на экране (src/profile-card.js), и отдаём системе.
import { STORY, STORY_BOX, storyShapes } from "./profile-card.js";

const loadImage = (src) =>
  new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous"; // иначе холст с чужим фото не отдаст картинку
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

function paint(ctx, [tag, a], photo, sans) {
  ctx.globalAlpha = a.opacity ?? 1;
  if (tag === "text") {
    ctx.font = `${a.fontWeight || 400} ${a.fontSize}px ${a.font === "etno" ? `"Этно", ${sans}` : sans}`;
    ctx.letterSpacing = `${a.letterSpacing || 0}px`;
    ctx.textAlign = a.textAnchor === "middle" ? "center" : a.textAnchor;
    ctx.fillStyle = a.fill;
    return ctx.fillText(a.value, a.x, a.y);
  }
  if (tag === "photo") {
    const side = Math.min(photo.width, photo.height);
    ctx.save();
    ctx.beginPath();
    ctx.arc(a.cx, a.cy, a.r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(photo, (photo.width - side) / 2, (photo.height - side) / 2, side, side, a.cx - a.r, a.cy - a.r, a.r * 2, a.r * 2);
    return ctx.restore();
  }
  const shape = new Path2D(tag === "path" ? a.d : undefined);
  if (tag === "circle") shape.arc(a.cx, a.cy, a.r, 0, Math.PI * 2);
  if (tag === "rect") {
    if (a.rx && shape.roundRect) shape.roundRect(a.x, a.y, a.width, a.height, a.rx);
    else shape.rect(a.x, a.y, a.width, a.height);
  }
  if (a.fill !== "none") {
    ctx.fillStyle = a.fill;
    ctx.fill(shape);
  }
  if (a.stroke) {
    ctx.strokeStyle = a.stroke;
    ctx.lineWidth = a.strokeWidth;
    ctx.lineCap = a.strokeLinecap || "butt";
    ctx.stroke(shape);
  }
}

async function storyFile(card) {
  const sans = getComputedStyle(document.body).fontFamily;
  const [photo] = await Promise.all([loadImage(card.photo), document.fonts.load('40px "Этно"', "А"), document.fonts.load('800 36px "Этно Цифры"', "0")]);
  const canvas = document.createElement("canvas");
  canvas.width = STORY.w;
  canvas.height = STORY.h;
  const ctx = canvas.getContext("2d");
  const k = STORY.w / STORY_BOX[2];
  ctx.setTransform(k, 0, 0, k, -STORY_BOX[0] * k, -STORY_BOX[1] * k);
  for (const shape of storyShapes({ ...card, photo: photo && card.photo })) paint(ctx, shape, photo, sans);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("toBlob");
  return new File([blob], "viamia.png", { type: "image/png" });
}

// системное окно «поделиться»; браузер не умеет делиться файлами — скачиваем. true — картинка скачана
export async function shareCard(card) {
  const file = await storyFile(card);
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return false;
    } catch (e) {
      if (e.name === "AbortError") return false; // человек закрыл окно
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}
