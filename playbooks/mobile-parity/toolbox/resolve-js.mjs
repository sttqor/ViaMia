// node-загрузчик для скриптов toolbox: импорт без расширения (как в src/, под Vite) → пробуем .js
import { register } from "node:module";
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
  try { return await next(s, c); } catch (e) {
    if (e.code === "ERR_MODULE_NOT_FOUND" && s.startsWith(".") && !s.split("/").pop().includes(".")) return next(s + ".js", c);
    throw e;
  }
}`),
  import.meta.url,
);
