module.exports = [
  [`style={{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: c.accent, transform: [{ scale: on ? 1.08 : 1 }], shadowColor: c.accent, shadowOpacity: 0.42, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}>
                        <tab.Icon color={c.onDark} size={19} />`,
   // «Маршрут»: в покое — терракотовый контур, заливка — только когда вкладка выбрана
   `style={{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.accent : "transparent", borderWidth: on ? 0 : 1.8, borderColor: c.accent }}>
                        <tab.Icon color={on ? c.onDark : c.accent} size={19} />`],
  [`style={{ ...(tab.accent ? FONT.heavy : FONT.bold), fontSize: 11, color }}`, `style={{ ...(on ? FONT.bold : FONT.ui), fontSize: 11, color }}`],
];
module.exports.push([`const color = on || tab.accent ? c.accent : c.ink;`, `const color = on ? c.accent : c.ink;`]);
