// JSX для src/table-models.jsx и src/place-models.jsx в телефоне (подключает mobile/babel.config.js).
// Там рисунок записан как svg браузера: <path className="m-white" …>. Здесь строчные теги
// становятся компонентами react-native-svg, а className — цветами из темы (ArtClasses).
// Геометрия и поворот остаются в общих файлах — ничего не копируем.
import { createElement, Fragment, useContext } from "react";
import { jsx as rjsx, jsxs as rjsxs } from "react/jsx-runtime";
import { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { ArtClasses } from "./art";

const TAGS = { circle: Circle, ellipse: Ellipse, g: G, path: Path, rect: Rect };

function SvgNode({ tag, className, ...rest }) {
  const cls = useContext(ArtClasses);
  const El = TAGS[tag];
  if (!El) throw new Error(`svg: нет тега <${tag}>`);
  // как .table-item .art * { vector-effect: non-scaling-stroke } — линия не толстеет, когда предмет растёт
  const shape = tag === "g" ? null : { vectorEffect: "non-scaling-stroke" };
  return createElement(El, { ...shape, ...(className ? cls[className] : null), ...rest });
}

const wrap = (fn) => (type, props, key) => (typeof type === "string" ? fn(SvgNode, { ...props, tag: type }, key) : fn(type, props, key));
export const jsx = wrap(rjsx);
export const jsxs = wrap(rjsxs);
export { Fragment };
