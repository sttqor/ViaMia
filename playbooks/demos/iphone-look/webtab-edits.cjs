module.exports = [
  [`/* выделенная вкладка «Маршрут»: терракотовый кружок, подпись всегда терракотовая */
.tabbar-item.is-accent {
  color: var(--terracotta-dark);
}`, `/* выделенная вкладка «Маршрут»: в покое — терракотовый контур, заливка — когда выбрана (как в iOS: цвет = выбранная вкладка) */`],
  [`  color: var(--on-dark);
  background: linear-gradient(150deg, #e0663d 0%, var(--terracotta) 55%, var(--terracotta-deep) 100%);
  box-shadow:
    0 4px 12px rgba(212, 83, 43, 0.42),
    inset 0 1px 0 rgba(255, 255, 255, 0.35),
    inset 0 -1px 1px rgba(0, 0, 0, 0.12);
  transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease;
}

.tabbar-item.is-accent.is-on .tabbar-accent-icon {
  transform: scale(1.08);
  box-shadow:
    0 0 0 3px rgba(212, 83, 43, 0.18),
    0 6px 16px rgba(212, 83, 43, 0.5),
    inset 0 1px 0 rgba(255, 255, 255, 0.35),
    inset 0 -1px 1px rgba(0, 0, 0, 0.12);
}

.tabbar-item.is-accent > span:last-child {
  font-weight: 700;
}`, `  color: var(--terracotta-dark);
  background: transparent;
  box-shadow: inset 0 0 0 1.8px var(--terracotta);
  transition: background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}

.tabbar-item.is-accent.is-on .tabbar-accent-icon {
  color: var(--on-dark);
  background: var(--terracotta);
  box-shadow: none;
}`],
];
