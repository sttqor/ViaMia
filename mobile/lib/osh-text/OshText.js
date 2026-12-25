// react-native для кода приложения (подставляет metro.config.js): всё как есть, только Text сам рисует
// цифры шрифтом «как на часах» (assets/fonts/etno-digits-*.ttf, scripts/make-digits.py) — новые цены, даты, время сразу такие.
import { createElement, forwardRef } from "react";
import * as RN from "react-native";

export * from "react-native";

const fontFor = (style) => {
  const w = RN.StyleSheet.flatten(style)?.fontWeight;
  const n = w === "bold" ? 700 : parseInt(w, 10) || 400;
  return n >= 800 ? "EtnoDigits800" : n >= 600 ? "EtnoDigits700" : "EtnoDigits500";
};

function withDigits(children, fontFamily) {
  const map = (c, i) => {
    if (typeof c === "number") c = String(c);
    if (typeof c !== "string" || !/\d/.test(c)) return c;
    return c.split(/(\d+)/).map((part, j) =>
      j % 2 ? createElement(RN.Text, { key: `${i}-${j}`, style: { fontFamily, fontWeight: "normal" } }, part) : part,
    );
  };
  return Array.isArray(children) ? children.map(map).flat() : map(children, 0);
}

export const Text = forwardRef(function Text(props, ref) {
  const kids = withDigits(props.children, fontFor(props.style));
  // массив — отдельными аргументами, как в JSX: иначе React просит key у каждого ребёнка
  return Array.isArray(kids) ? createElement(RN.Text, { ...props, ref }, ...kids) : createElement(RN.Text, { ...props, ref }, kids);
});
