// Агентства из списка туров: имя, число туров, логотип; проверенные — первыми. Контактов и сайта у туриста нет.
// Общее для веба (ToursView) и телефона (mobile).
export function agenciesOf(tours) {
  const map = new Map();
  for (const x of tours) {
    if (!x.agencyName) continue;
    const a = map.get(x.agencyName) || { name: x.agencyName, count: 0 };
    a.count += 1;
    if (x.agencyVerified) a.verified = true;
    if (x.agencyLogo) a.logo = x.agencyLogo;
    map.set(x.agencyName, a);
  }
  return [...map.values()].sort((x, y) => Number(!!y.verified) - Number(!!x.verified));
}

// туры одного агентства: с аккаунтом — по id, туры с сайтов — по имени
export const agencyToursOf = (tours, { id, name }) => tours.filter((x) => (id ? x.agencyId === id : !x.agencyId && x.agencyName === name));
