// Местные названия для голосового ввода: TERMS — подсказки распознавателю, FIXES — правки услышанного ДО перевода.
// Добавить: как слышит система (маленькими буквами) → как правильно.
const FIXES = {
  "сулейман тоо": "Сулайман-Тоо",
  "сулайман тоо": "Сулайман-Тоо",
  "сулейман-тоо": "Сулайман-Тоо",
  "жайма базар": "Жайма базар",
  "джайма базар": "Жайма базар",
  "ак бура": "Ак-Бура",
  "ак буура": "Ак-Бура",
  "арслан боб": "Арсланбоб",
  "suleiman too": "Sulaiman-Too",
  "sulaiman too": "Sulaiman-Too",
  "solomon too": "Sulaiman-Too",
  "jayma bazaar": "Jayma Bazaar",
  "jaima bazaar": "Jayma Bazaar",
  "ak bura": "Ak-Buura",
  "ak buura": "Ak-Buura",
  "arslan bob": "Arslanbob",
};
export const TERMS = [...new Set(Object.values(FIXES))];

// \b кириллицу не понимает — границы слова задаём буквами
const LETTER = "[a-zа-яёңөү]";
const PATTERN = new RegExp(`(?<!${LETTER})(?:${Object.keys(FIXES).join("|")})(?!${LETTER})`, "gi");
export const fixTerms = (text) => text.replace(PATTERN, (found) => FIXES[found.toLowerCase()]);
