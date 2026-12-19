// правка стилей с учётом CRLF: node patch.cjs <файл> <правки.cjs>, правки — массив [было, стало]
const fs = require("fs");
const [file, edits] = process.argv.slice(2);
const raw = fs.readFileSync(file, "utf8");
const crlf = raw.includes("\r\n");
let s = raw.replace(/\r\n/g, "\n");
for (const [a, b] of require(require("path").resolve(edits))) {
  if (!s.includes(a)) throw new Error("не найдено: " + a.slice(0, 80));
  s = s.replace(a, b);
}
fs.writeFileSync(file, crlf ? s.replace(/\n/g, "\r\n") : s);
console.log("ok", file);
