// Как по умолчанию в Expo, плюс одно правило: рисунки предметов «Советов» из ../src
// (table-models.jsx, place-models.jsx) записаны как svg браузера. Для них JSX идёт через
// mobile/lib/tips/jsx-runtime.js (адрес viamia-svg — в metro.config.js), и телефон рисует
// те же детали через react-native-svg, не копируя геометрию.
const path = require("path");

const presetExpo = require.resolve("babel-preset-expo", { paths: [path.dirname(require.resolve("expo/package.json"))] });

module.exports = function (api) {
  api.cache(true);
  return {
    presets: [presetExpo],
    overrides: [
      {
        // функция, а не RegExp: Metro иногда грузит конфиг без имени файла, и RegExp тогда — ошибка
        test: (file) => !!file && /[\\/]src[\\/](table|place)-models\.jsx$/.test(file),
        plugins: [["@babel/plugin-transform-react-jsx", { runtime: "automatic", importSource: "viamia-svg" }]],
      },
    ],
  };
};
