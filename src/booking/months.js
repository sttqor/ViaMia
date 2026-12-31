// Месяцы ленты дней: { key: "2027-07", date, at — место первого дня в ленте, again — тот же месяц, что первый, но через год }
export function monthsOf(dates) {
  const out = [];
  dates.forEach((d, at) => {
    const key = d.key.slice(0, 7);
    if (out.at(-1)?.key !== key) out.push({ key, date: d.date, at, again: out.length > 0 && key.slice(5) === out[0].key.slice(5) });
  });
  return out;
}
