// Метки карты для телефона: те же svg, что на сайте (src/map-pins.js), → PNG 1×/2×/3× в mobile/assets/pins/.
// Родная карта в телефоне svg не читает, поэтому картинки. Рисует Edge без окна (canvas → PNG).
// Запуск из корня: node --import ./playbooks/mobile-parity/toolbox/resolve-js.mjs playbooks/mobile-parity/toolbox/make-pins.mjs
// Поменяли цвет или значок категории в src/mapStyle.js — запустить снова.
import { spawnSync } from "node:child_process";
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MAP_CATS } from "../../../src/mapStyle.js";
import { ARROW_SIZE, ARROW_SVG, pinSize, pinSvg } from "../../../src/map-pins.js";

const EDGE = process.env.EDGE || "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const OUT = join(import.meta.dirname, "..", "..", "..", "mobile", "assets", "pins");

const items = [
  ...MAP_CATS.map((c) => ({ name: `pin-${c.id}`, svg: pinSvg(c), size: pinSize(c.id) })),
  { name: "nav-arrow", svg: ARROW_SVG, size: ARROW_SIZE },
];

// страница рисует каждую метку на canvas в 1×, 2×, 3× и кладёт data-URL в <pre>
const page = `<!doctype html><meta charset="utf-8"><pre id="out"></pre><script>
const items = ${JSON.stringify(items)};
(async () => {
  const res = {};
  for (const it of items) {
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(it.svg);
    await img.decode();
    for (const k of [1, 2, 3]) {
      const cv = document.createElement("canvas");
      cv.width = cv.height = it.size * k;
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      res[it.name + (k > 1 ? "@" + k + "x" : "")] = cv.toDataURL("image/png");
    }
  }
  document.getElementById("out").textContent = JSON.stringify(res);
})();
</script>`;

const tmp = mkdtempSync(join(tmpdir(), "pins-"));
try {
  const html = join(tmp, "pins.html");
  writeFileSync(html, page);
  // вывод — в файл, не в трубу: вспомогательные процессы Edge держат трубу открытой, и чтение висит
  const dumpFile = join(tmp, "dom.html");
  const fd = openSync(dumpFile, "w");
  spawnSync(
    EDGE,
    ["--headless=new", "--disable-gpu", `--user-data-dir=${join(tmp, "edge")}`, "--virtual-time-budget=5000", "--dump-dom", `file:///${html.replace(/\\/g, "/")}`],
    { stdio: ["ignore", fd, "ignore"], timeout: 60000 },
  );
  closeSync(fd);
  const dom = readFileSync(dumpFile, "utf8");
  const json = dom.match(/<pre id="out">([^<]*)<\/pre>/)?.[1];
  if (!json) throw new Error("Edge не отдал картинки");
  const res = JSON.parse(json.replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
  mkdirSync(OUT, { recursive: true });
  for (const [name, url] of Object.entries(res)) writeFileSync(join(OUT, `${name}.png`), Buffer.from(url.split(",")[1], "base64"));
  console.log("ok", Object.keys(res).length, "png →", OUT);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
