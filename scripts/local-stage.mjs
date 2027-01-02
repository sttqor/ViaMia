// Приложение с настоящими правилами базы на своём компьютере: node scripts/local-stage.mjs → http://localhost:5175
// База — PGlite в памяти (схема и миграции проекта), перезапустили — всё сначала. В сеть о брони ничего не уходит.
// Вход — любая почта, код 000000. Готовые: owner@test.local (агентство), guide@test.local (гид), admin@test.local (модератор).
// Турист и агентство одновременно: http://localhost:5175 и http://127.0.0.1:5175 — у каждого адреса свой вход.
// shortcut: нет живых обновлений, файлов и оплаты — их проверять на тестовой базе (vite --mode staging).
import http from "node:http";
import { createServer } from "vite";
import { makeDb } from "../supabase/local-db.mjs";
import { SELF_TOURS } from "../src/selfTours.js";
import { parseSelect, selectSql, whereSql, orderSql, ident } from "./local-rest.mjs";

const DB_PORT = 54329;
const APP_PORT = 5175;
const CODE = "000000";

const db = await makeDb();
const one = async (sql, args) => (await db.query(sql, args)).rows[0];

// внешние ключи «таблица.ссылка → таблица» и виды аргументов функций
const fks = (await db.query(`select c.conrelid::regclass::text t, a.attname col, c.confrelid::regclass::text ref from pg_constraint c
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] where c.contype = 'f' and array_length(c.conkey, 1) = 1`)).rows;
const fns = (await db.query(`select p.proname ref, t.typname t from pg_proc p join pg_type t on t.oid = p.proargtypes[0] where p.pronargs = 1 and t.typtype = 'c'`)).rows;
const link = (table, ref, kind) => (kind === "fn" ? fns : fks).find((f) => f.t === table && f.ref === ref)?.[kind === "fn" ? "ref" : "col"];

const user = async (email) => (await one("select id from auth.users where email = $1", [email])) || (await one("insert into auth.users (email) values ($1) returning id", [email]));
async function seed() {
  const [owner, admin] = [await user("owner@test.local"), await user("admin@test.local")];
  await db.query("insert into admins values ($1)", [admin.id]);
  const agency = await one("insert into agencies (name, owner_user_id, status, verified, inn, phone) values ('Тестовое агентство', $1, 'approved', true, '12345678901234', '+996 555 000 000') returning id", [owner.id]);
  await db.query("insert into guides (agency_id, name, langs, phone, email) values ($1, 'Тестовый гид', '{ru,en}', '+996 555 000 001', 'guide@test.local')", [agency.id]);
  await db.query(
    `insert into tours (id, agency_id, title, type, category, place, duration, price, lat, lng, status, images, meeting, description, group_size, itinerary, regions) values
     ('TEST1', $1, 'Тестовый тур на Сулайман-Тоо', 'Экскурсия', 'tours', 'Ош', '3 часа', 20, 40.53, 72.79, 'published', $2, 'у главного входа', 'Тур для проверки брони.', 'до 4 человек', '[{"time":"09:00","title":"Встреча у входа"},{"time":"10:00","title":"Подъём"}]', '{osh}')`,
    [agency.id, [SELF_TOURS[0].image]]);
}

// запрос от имени вошедшего: те же права и правила строк, что в Supabase
let queue = Promise.resolve();
function as(uid, run) {
  const job = queue.then(() =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('t.uid', $1, true), set_config('t.role', $2, true)", [uid || "", uid ? "authenticated" : "anon"]);
      await tx.exec(`set local role ${uid ? "authenticated" : "anon"}`);
      return run(tx);
    })
  );
  queue = job.catch(() => {});
  return job;
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sessionOf = (id, email) => {
  const exp = Math.floor(Date.now() / 1000) + 30 * 86400;
  return {
    access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id, exp, role: "authenticated" })}.local`,
    refresh_token: id, token_type: "bearer", expires_in: 30 * 86400, expires_at: exp, user: userOf(id, email),
  };
};
const userOf = (id, email) => ({ id, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, identities: [], created_at: "2027-01-01T00:00:00Z" });
const uidOf = (req) => {
  const [, body] = (req.headers.authorization || "").replace("Bearer ", "").split(".");
  try {
    return JSON.parse(Buffer.from(body, "base64url")).sub || null;
  } catch {
    return null; // ключ гостя — не токен
  }
};

async function auth(path, req, body, url) {
  if (path === "settings") return [200, { external: { email: true, phone: false } }];
  if (path === "otp") return [200, {}];
  if (path === "logout") return [204];
  if (path === "verify") {
    if (body.token !== CODE) return [403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" }];
    return [200, sessionOf((await user(body.email)).id, body.email)];
  }
  const id = path === "token" && url.searchParams.get("grant_type") === "refresh_token" ? body.refresh_token : uidOf(req);
  const row = id && (await one("select id, email from auth.users where id = $1", [id]));
  if (!row) return [401, { code: 401, error_code: "bad_jwt", msg: "no session" }];
  return [200, path === "token" ? sessionOf(row.id, row.email) : userOf(row.id, row.email)];
}

async function rpc(tx, name, body) {
  const { rows } = await tx.query("select p.proretset set, t.typtype kind, t.typname type from pg_proc p join pg_type t on t.oid = p.prorettype join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1", [name]);
  if (!rows[0]) return [404, { code: "PGRST202", message: `нет функции ${name}` }];
  const args = Object.entries(body || {}).filter(([, v]) => v !== undefined);
  // массив и объект — как в PostgREST: по виду аргумента; строкой их понимает сам Postgres
  const text = (v) => (Array.isArray(v) ? `{${v.map((x) => JSON.stringify(String(x))).join(",")}}` : v && typeof v === "object" ? JSON.stringify(v) : v);
  const call = `public.${ident(name)}(${args.map(([k, v]) => `${ident(k)} => ${v === null ? "null" : `'${String(text(v)).replaceAll("'", "''")}'`}`).join(", ")})`;
  const { set, kind, type } = rows[0];
  if (type === "void") return [204, await tx.query(`select ${call}`).then(() => undefined)];
  if (set || type === "record") return [200, (await tx.query(`select coalesce(jsonb_agg(to_jsonb(r)), '[]') d from ${call} r`)).rows[0].d];
  return [200, (await tx.query(`select to_jsonb(${kind === "c" ? "r" : "r.r"}) d from ${call} r${kind === "c" ? "" : "(r)"}`)).rows[0]?.d ?? null];
}

async function rest(tx, table, req, body, q) {
  const prefer = req.headers.prefer || "";
  const cols = selectSql(parseSelect(q.get("select") || "*"), "t", table, link);
  const where = whereSql(q, "t");
  const src = `public.${ident(table)}`;
  const rowsJson = JSON.stringify(Array.isArray(body) ? body : [body]);
  const keys = [...new Set((Array.isArray(body) ? body : [body || {}]).flatMap(Object.keys))].map(ident);
  let sql, args = [rowsJson];
  if (req.method === "GET" || req.method === "HEAD") {
    sql = `select ${cols} from ${src} t ${where} ${orderSql(q, "t")} ${q.get("limit") ? `limit ${Number(q.get("limit"))}` : ""}`;
    args = [];
  } else if (req.method === "POST") {
    const key = q.get("on_conflict")?.split(",").map(ident).join(",") || (prefer.includes("resolution=merge") ? (await tx.query(`select string_agg(quote_ident(a.attname), ',') k from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey) where i.indisprimary and i.indrelid = $1::regclass`, [src])).rows[0].k : "");
    const up = key ? `on conflict (${key}) do update set ${keys.map((k) => `${k} = excluded.${k}`).join(", ")}` : "";
    sql = `insert into ${src} as t (${keys}) select ${keys} from jsonb_populate_recordset(null::${src}, $1::jsonb) ${up}`;
  } else if (req.method === "PATCH") {
    sql = `update ${src} as t set ${keys.map((k) => `${k} = j.${k}`).join(", ")} from jsonb_populate_recordset(null::${src}, $1::jsonb) j ${where}`;
  } else {
    sql = `delete from ${src} as t ${where}`;
    args = [];
  }
  const back = req.method === "GET" || req.method === "HEAD" || prefer.includes("return=representation");
  if (!back) return [201, await tx.query(sql, args).then(() => undefined)];
  if (req.method !== "GET" && req.method !== "HEAD") sql += ` returning ${cols}`;
  const { rows } = await tx.query(`with r as (${sql}) select to_jsonb(r) d from r`, args);
  const list = rows.map((r) => r.d);
  if (!(req.headers.accept || "").includes("pgrst.object")) return [200, list];
  if (list.length === 1) return [200, list[0]];
  return [406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${list.length} rows` }];
}

const bodyOf = async (req) => {
  let s = "";
  for await (const c of req) s += c;
  return s ? JSON.parse(s) : undefined;
};

http
  .createServer(async (req, res) => {
    const cors = { "access-control-allow-origin": req.headers.origin || "*", "access-control-allow-headers": req.headers["access-control-request-headers"] || "*", "access-control-allow-methods": "GET,POST,PATCH,DELETE,PUT,HEAD" };
    const send = (code, data) => res.writeHead(code, { ...cors, "content-type": "application/json" }).end(data === undefined ? "" : JSON.stringify(data));
    if (req.method === "OPTIONS") return send(200);
    const url = new URL(req.url, "http://local");
    const [, api, , ...path] = url.pathname.split("/");
    try {
      const body = await bodyOf(req);
      if (api === "auth") return send(...(await auth(path.join("/"), req, body || {}, url)));
      if (api !== "rest") return send(404, { message: "здесь этого нет" });
      const uid = uidOf(req);
      const [code, data] = await as(uid, (tx) => (path[0] === "rpc" ? rpc(tx, path[1], body) : rest(tx, path[0], req, body, url.searchParams)));
      if (code >= 400) console.log(req.method, url.pathname, code, data);
      send(code, data);
    } catch (e) {
      console.log("ОШИБКА", req.method, decodeURIComponent(req.url), e.code, e.message);
      send(e.code === "42501" ? 403 : 400, { code: e.code, message: e.message, details: e.detail, hint: e.hint });
    }
  })
  .listen(DB_PORT, "127.0.0.1"); // только этот компьютер: вход здесь без настоящей проверки

await seed();
process.env.VITE_SUPABASE_URL = `http://127.0.0.1:${DB_PORT}`;
process.env.VITE_SUPABASE_ANON_KEY = "local";
const vite = await createServer({ server: { port: APP_PORT, strictPort: true, host: "127.0.0.1" } });
await vite.listen();
console.log(`приложение: http://localhost:${APP_PORT} и http://127.0.0.1:${APP_PORT}; код входа ${CODE}`);
