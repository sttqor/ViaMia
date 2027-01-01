// Запросы supabase-js (PostgREST) → SQL. Только то, чем пользуется приложение; для scripts/local-stage.mjs
export const ident = (s) => {
  if (!/^[a-z_][a-z0-9_]*$/i.test(s)) throw new Error(`имя: ${s}`);
  return `"${s}"`;
};
const quote = (v) => `'${String(v).replaceAll("'", "''")}'`;

// запятые верхнего уровня: «*,tour:tours(title,agency:agencies(name))» → две части
function split(s) {
  const out = [];
  let depth = 0, from = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")") depth--;
    else if (s[i] === "," && !depth) { out.push(s.slice(from, i)); from = i + 1; }
  }
  return [...out, s.slice(from)].map((x) => x.trim()).filter(Boolean);
}

export const parseSelect = (s) =>
  split(s).map((part) => {
    const m = part.match(/^(?:(\w+):)?(\w+)\((.*)\)$/s);
    return m ? { as: m[1] || m[2], table: m[2], cols: parseSelect(m[3]) } : { col: part };
  });

// link(таблица, связанная) — столбец внешнего ключа
export function selectSql(cols, alias, table, link) {
  return cols
    .map((c) => {
      if (c.col) return c.col === "*" ? `${alias}.*` : `${alias}.${ident(c.col)}`;
      const inner = `${alias}_${c.as}`;
      const own = link(table, c.table);
      // функция с именем связи (agencies(tours)) важнее внешнего ключа: она отдаёт открытую часть карточки
      if (link(table, c.table, "fn")) return `(select to_jsonb(x) from (select ${selectSql(c.cols, inner, c.table, link)} from public.${ident(c.table)}(${alias}) ${inner}) x) as ${ident(c.as)}`;
      const sub = (on) => `select ${selectSql(c.cols, inner, c.table, link)} from public.${ident(c.table)} ${inner} where ${on}`;
      if (own) return `(select to_jsonb(x) from (${sub(`${inner}.id = ${alias}.${ident(own)}`)}) x) as ${ident(c.as)}`;
      const back = link(c.table, table);
      if (!back) throw new Error(`нет связи ${table} → ${c.table}`);
      return `(select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (${sub(`${inner}.${ident(back)} = ${alias}.id`)}) x) as ${ident(c.as)}`;
    })
    .join(", ");
}

const OPS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };
const NOT_FILTERS = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

function cond(col, rule, alias) {
  const name = `${alias}.${ident(col)}`;
  const [op, ...rest] = rule.split(".");
  const val = rest.join(".");
  if (op === "not") return `not (${cond(col, val, alias)})`;
  if (op === "is" && /^(null|true|false)$/.test(val)) return `${name} is ${val}`;
  if (op === "in") return `${name} in (${split(val.slice(1, -1)).map((v) => quote(v.replace(/^"|"$/g, ""))).join(",") || "null"})`;
  if (!OPS[op]) throw new Error(`условие: ${op}`);
  return `${name} ${OPS[op]} ${quote(val)}`;
}
const group = (s, word, alias) =>
  `(${split(s.slice(1, -1)).map((p) => {
    const m = p.match(/^(and|or)(\(.*\))$/s);
    return m ? group(m[2], m[1], alias) : cond(p.slice(0, p.indexOf(".")), p.slice(p.indexOf(".") + 1), alias);
  }).join(` ${word} `)})`;

export function whereSql(q, alias) {
  const all = [...q].filter(([k]) => !NOT_FILTERS.has(k)).map(([k, v]) => (k === "or" || k === "and" ? group(v, k, alias) : cond(k, v, alias)));
  return all.length ? `where ${all.join(" and ")}` : "";
}

export const orderSql = (q, alias) =>
  q.has("order")
    ? `order by ${split(q.getAll("order").join(",")).map((p) => {
        const [col, ...how] = p.split(".");
        return `${alias}.${ident(col)} ${how.includes("desc") ? "desc" : "asc"}${how.includes("nullsfirst") ? " nulls first" : how.includes("nullslast") ? " nulls last" : ""}`;
      }).join(", ")}`
    : "";
