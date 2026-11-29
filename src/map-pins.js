// Метки карты как svg-строки (без JSX и DOM): цветной круг, белая обводка, белый значок lucide.
// shortcut: на сайте пока своя копия в OshMap.jsx (pinSvg, ARROW_SVG) — заменить импортом, когда разрешат править OshMap.jsx.
// Телефон берёт готовые PNG из этих строк: playbooks/mobile-parity/toolbox/make-pins.mjs → mobile/assets/pins/.

export const pinSize = (catId) => (catId === "tours" ? 38 : 28);

// векторная иконка lucide → строка svg (без рендера React: берём её iconNode)
export function iconMarkup(Icon) {
  const nodes = Icon.render({}, null)?.props?.iconNode ?? [];
  const esc = (v) => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return nodes
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs)
        .filter(([k]) => k !== "key")
        .map(([k, v]) => `${k}="${esc(v)}"`)
        .join(" ");
      return `<${tag} ${a}/>`;
    })
    .join("");
}

// круглая метка размера size (логические точки); рисуется в 2× для чёткости
export function pinSvg(cat, size = pinSize(cat.id)) {
  const r = size / 2 - 1.5;
  const icon = size * 0.5;
  const off = (size - icon) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size * 2}" height="${size * 2}" viewBox="0 0 ${size} ${size}">` +
    `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="${cat.color}" stroke="#fff" stroke-width="2"/>` +
    `<g transform="translate(${off} ${off}) scale(${icon / 24})" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">` +
    iconMarkup(cat.Icon) +
    "</g></svg>"
  );
}

// стрелка «я» для навигации: терракотовый наконечник в белом круге, смотрит вверх (на север); 48 точек
export const ARROW_SIZE = 48;
export const ARROW_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 48 48">' +
  '<circle cx="24" cy="24" r="21" fill="#fff" stroke="#E8E0D4" stroke-width="1.5"/>' +
  '<path d="M24 9 L35 36 L24 30 L13 36 Z" fill="#D4532B" stroke="#B8431F" stroke-width="1.5" stroke-linejoin="round"/></svg>';
