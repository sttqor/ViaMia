module.exports = [
  // шрифт как на iPhone: SF Pro на устройствах Apple, Inter — на остальных
  [`@import url("https://fonts.googleapis.com/css2?family=Manrope:wght@500;700;800&family=Playfair+Display:wght@700;800;900&display=swap");`,
   `@import url("https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&display=swap");`],
  [`  --terracotta: #d4532b;`, `  --terracotta: #c0461f; /* белый текст на нём — 5.1:1 (было 4.1) */`],
  [`  --radius-card: 20px;`, `  --radius-card: 22px;`],
  [`  --shadow-float: 0 10px 30px rgba(30, 38, 56, 0.12);`,
   `  --shadow-float: 0 10px 30px rgba(30, 38, 56, 0.12);
  --shadow-card: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px rgba(60, 45, 30, 0.07); /* карточки без рамки, как в iOS */
  --fill: rgba(120, 110, 95, 0.12); /* серая заливка кнопок и чипов, как в iOS */`],
  [`  --sans: "Manrope", system-ui, sans-serif;
  --display: "Playfair Display", Georgia, serif;`,
   `  --sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif;
  --display: -apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, system-ui, sans-serif;`],
  [`  --fs-2xl: 28px; /* крупные заголовки Playfair */`, `  --fs-2xl: 28px; /* крупные заголовки */`],
  [`  --hover: rgba(255, 255, 255, 0.08);
  --wx-day:`, `  --hover: rgba(255, 255, 255, 0.08);
  --fill: rgba(255, 255, 255, 0.1);
  --shadow-card: 0 1px 2px rgba(0, 0, 0, 0.3), 0 8px 24px rgba(0, 0, 0, 0.25);
  --wx-day:`],
  [`.card {
  background: var(--card);
  border-radius: var(--radius-card);
  border: 1px solid var(--line);
  overflow: hidden;
}`, `.card {
  background: var(--card);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  overflow: hidden;
}`],
  [`.pill {
  min-height: var(--h-chip);
  border: 1.5px solid var(--line);
  background: var(--card);`, `.pill {
  min-height: var(--h-chip);
  border: 1.5px solid transparent;
  background: var(--fill);`],
  [`.badge {
  position: absolute;
  top: 10px;
  left: 10px;
  background: var(--card);
  color: var(--ink);
  font-size: var(--fs-xs);
  font-weight: 800;`, `.badge {
  position: absolute;
  top: 10px;
  left: 10px;
  background: var(--glass);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;`],
  [`/* иконки-кнопки: белый круг с тонкой рамкой, без «стекла» */`, `/* сердечко на фото: стеклянный круг, как в iOS */`],
  [`  background: var(--card);
  border: 1px solid var(--line);
  transition: transform 0.15s ease;
}`, `  background: var(--glass);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border: 0.5px solid var(--glass-lens);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.12);
  transition: transform 0.15s ease;
}`],
  [`.cta {
  background: var(--orange);
  color: var(--on-dark);
  border: none;
  border-radius: var(--radius-btn);
  font-weight: 800;
  font-size: var(--fs-md);`, `.cta {
  background: var(--orange);
  color: var(--on-dark);
  border: none;
  border-radius: var(--radius-pill); /* капсула, как в iOS */
  font-weight: 600;
  font-size: var(--fs-lg);`],
  [`.cta.ghost {
  background: var(--card);
  color: var(--ink);
  border: 1.5px solid var(--line);`, `.cta.ghost {
  background: var(--fill);
  color: var(--ink);
  border: none;`],
];
