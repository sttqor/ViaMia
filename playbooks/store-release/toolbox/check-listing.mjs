// Тексты страницы Google Play влезают в лимиты: node playbooks/store-release/toolbox/check-listing.mjs
import { readFileSync } from "node:fs";

const LIMIT = { title: 30, short: 80, full: 4000 };
const text = readFileSync(new URL("store-listing-languages.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const langs = text.split(/^## /m).slice(1);
let bad = langs.length === 12 ? 0 : 1;
for (const block of langs) {
  const [, lang, title, short, full] = /^(\w+)\ntitle: (.+)\nshort: (.+)\nfull:\n([\s\S]+)$/.exec(block) || [];
  const size = { title: title?.length, short: short?.length, full: full?.trim().length };
  const over = Object.keys(LIMIT).filter((k) => !(size[k] <= LIMIT[k]));
  bad += over.length;
  console.log(lang || block.slice(0, 20), JSON.stringify(size), over.length ? `НЕ ВЛЕЗЛО: ${over}` : "ok");
}
process.exit(bad ? 1 : 0);
