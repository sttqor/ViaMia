// Общий код (туры, переводы, вход, api) берётся из ../src — тот же, что у веб-версии.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const root = path.resolve(__dirname, "..");
const config = getDefaultConfig(__dirname);

config.watchFolders = [path.join(root, "src")];

const SRC = path.join(root, "src") + path.sep;
const SUPABASE = path.join(__dirname, "lib", "supabase.js");
const WEB_SUPABASE = path.join(root, "src", "supabase.js");
const SVG_JSX = path.join(__dirname, "lib", "tips", "jsx-runtime.js");
// В этой папке — только OshText.js. Metro запоминает, куда ведёт "react-native", один раз на папку: рядом с другими
// файлами OshText получал сам себя, и сборка (через раз — кто первый) падала при запуске. Сторожит src/osh-text.test.mjs
const OSH_TEXT = path.join(__dirname, "lib", "osh-text", "OshText.js");
const NODE_MODULES = path.sep + "node_modules" + path.sep;
const base = config.resolver.resolveRequest;
config.resolver.resolveRequest = (ctx, name, platform) => {
  if (name === "lucide-react") name = "lucide-react-native"; // те же имена иконок
  // рисунки предметов из src/*-models.jsx → react-native-svg (см. babel.config.js)
  if (name === "viamia-svg/jsx-runtime") return { type: "sourceFile", filePath: SVG_JSX };
  // код приложения получает react-native с нашим Text (цифры как на часах); пакеты и сам OshText — настоящий
  if (name === "react-native" && ctx.originModulePath !== OSH_TEXT && !ctx.originModulePath.includes(NODE_MODULES))
    return { type: "sourceFile", filePath: OSH_TEXT };
  const fromSrc = ctx.originModulePath.startsWith(SRC);
  // пакеты для ../src ищем в mobile/node_modules, иначе подхватится веб-React второй копией
  if (fromSrc && !name.startsWith(".")) ctx = { ...ctx, originModulePath: path.join(__dirname, "index.js") };
  const res = (base || ctx.resolveRequest)(ctx, name, platform);
  // src/supabase.js читает import.meta.env (Vite) — подменяем на мобильный клиент
  return res.filePath === WEB_SUPABASE ? { type: "sourceFile", filePath: SUPABASE } : res;
};

module.exports = config;
