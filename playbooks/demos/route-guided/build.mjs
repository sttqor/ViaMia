// Собирает entry.jsx в один файл playbooks/demos/route-guided.html (js и css внутри страницы).
// Запуск: node playbooks/demos/route-guided/build.mjs
import { build } from "vite";
import react from "@vitejs/plugin-react";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "tips-demo-"));
await build({
  configFile: false,
  root: here,
  logLevel: "warn",
  plugins: [react()],
  build: {
    outDir: tmp,
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 1e9,
    lib: { entry: join(here, "entry.jsx"), formats: ["iife"], name: "TipsDemo", fileName: () => "demo.js", cssFileName: "demo" },
  },
  define: { "process.env.NODE_ENV": '"production"' },
});
const files = readdirSync(tmp);
const js = readFileSync(join(tmp, "demo.js"), "utf8");
const cssFile = files.find((f) => f.endsWith(".css"));
const css = cssFile ? readFileSync(join(tmp, cssFile), "utf8") : "";
rmSync(tmp, { recursive: true, force: true });

// @import шрифтов выносим в <link>, остальное — внутрь <style>
const IMPORT = /@import\s*(?:url\()?["']([^"']+)["']\)?\s*;?/g;
const fonts = [...css.matchAll(IMPORT)][0];
const cssBody = css.replace(IMPORT, "").replace(/<\/style/gi, "<\\/style");

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Маршрут с гидом</title>
${fonts ? `<link rel="stylesheet" href="${fonts[1]}">` : ""}
<script>try{document.documentElement.dataset.theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}catch(e){}</script>
<style>${cssBody}
body{background:var(--bg);margin:0}
.demo{max-width:430px;margin:0 auto;padding:8px 16px 48px}
.demo-phone{max-width:430px;margin:0 auto}
.demo-lead{color:var(--muted);font-size:14px;margin:16px 0 0;line-height:1.5}
</style>
</head>
<body>
<div class="demo" style="padding-bottom:0"><p class="demo-lead">Вкладка «Маршрут», когда выбран режим «с гидом». Карты нет: дорогу знает гид. Тур, имя гида и время — примеры, в приложении будут фото туров.</p></div>
<div id="root" class="demo-phone"></div>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
writeFileSync(join(here, "..", "route-guided.html"), html);
console.log("ok", Math.round(html.length / 1024), "KB");
