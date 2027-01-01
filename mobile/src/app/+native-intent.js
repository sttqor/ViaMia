import { appPath } from "../../../src/place-card";

// Ссылка на тур или день открыла приложение (intentFilters в app.json) — ведём на свой экран. Остальные адреса не трогаем.
export const redirectSystemPath = ({ path }) => appPath(path) ?? path;
