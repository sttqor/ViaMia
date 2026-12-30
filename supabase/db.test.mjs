// Схема, миграции и права базы в Postgres прямо в node (PGlite), без сети: npm test
import { test, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const dir = new URL("./", import.meta.url);
const sql = (f) => fs.readFileSync(new URL(f, dir), "utf8").replace(/create extension[^;]*;/g, "");
const db = new PGlite();
const q = async (s) => (await db.query(s)).rows;
let owner, tourist, guide, stranger, admin, agency;

// выполнить от имени вошедшего пользователя — права и RLS как через API
async function as(uid, s) {
  await db.exec(`select set_config('t.uid', '${uid}', false), set_config('t.role', 'authenticated', false); set role authenticated`);
  try {
    return await q(s);
  } finally {
    await db.exec("reset role; select set_config('t.uid', '', false), set_config('t.role', '', false)");
  }
}
const book = async (uid, code, tour, days = 3) =>
  (await as(uid, `insert into booking_requests (code, tour_id, date, guests, name, contact) values ('${code}', '${tour}', current_date + ${days}, 2, 'Имя', 'контакт') returning id`))[0].id;
const say = (uid, id, body) => as(uid, `insert into booking_messages (booking_id, body) values ('${id}', '${body}') returning id, from_agency, from_guide`);

before(async () => {
  // то, что на Supabase уже есть
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema storage; create schema cron; create schema net;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, phone text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select nullif(current_setting('t.role', true), '') $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid, bucket_id text, name text);
    create function storage.foldername(t text) returns text[] language sql as $$ select string_to_array(t, '/') $$;
    create function cron.schedule(text, text, text) returns int language sql as $$ select 1 $$;
    create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint language sql as $$ select 1::bigint $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  await db.exec(sql("schema.sql"));
  for (const f of fs.readdirSync(new URL("migrations/", dir)).sort()) await db.exec(sql(`migrations/${f}`));

  [owner, tourist, guide, stranger, admin] = (
    await q("insert into auth.users (email) values ('o@x.kg'), ('t@x.kg'), ('g@x.kg'), ('s@x.kg'), ('a@x.kg') returning id")
  ).map((r) => r.id);
  await db.exec(`insert into admins values ('${admin}')`);
  agency = (await q(`insert into agencies (name, owner_user_id, status, inn) values ('Агентство', '${owner}', 'approved', '12345678901234') returning id`))[0].id;
  await db.exec(`insert into tours (id, agency_id, title, type, category, place, duration, price, lat, lng, status) values
    ('T1', '${agency}', 'Тур', 'x', 'tours', 'Ош', '2', 10, 40, 72, 'published'),
    ('LEAD', null, 'Без кабинета', 'x', 'tours', 'Ош', '2', 10, 40, 72, 'published')`);
});

test("агентство создаёт тур, но само не публикует", async () => {
  const add = (status, price = 10) =>
    as(owner, `insert into tours (agency_id, title, type, category, place, duration, price, lat, lng, status) values ('${agency}', 'Новый тур', 'x', 'tours', 'Ош', '2', ${price}, 40, 72, '${status}') returning status, published`);
  assert.deepEqual(await add("review"), [{ status: "review", published: false }]);
  assert.deepEqual(await add("published"), [{ status: "draft", published: false }]);
  // без цены — только черновик
  assert.deepEqual(await add("draft", "null"), [{ status: "draft", published: false }]);
  await assert.rejects(add("review", "null"), /tours_price_required/);
  await assert.rejects(add("review", 0), /tours_price_required/);
});

test("чужой не видит данные агентства и не отменяет чужую бронь", async () => {
  assert.equal((await as(stranger, "select inn from agencies")).length, 0);
  const id = await book(tourist, "CANCEL1", "T1", 5);
  assert.equal((await as(stranger, "select cancel_booking('CANCEL1') ok"))[0].ok, false);
  assert.equal((await as(stranger, `select * from booking_requests where id = '${id}'`)).length, 0);
  assert.equal((await as(tourist, "select cancel_booking('CANCEL1') ok"))[0].ok, true);
});

test("гид удалил аккаунт — связь стёрта, бронь с ним подтверждается", async () => {
  const g = (await q(`insert into guides (agency_id, name, email) values ('${agency}', 'Гид', 'g@x.kg') returning id`))[0].id;
  assert.equal((await as(guide, "select claim_guide() n"))[0].n, 1);
  // агентство не может вписать чужой аккаунт
  await as(owner, `update guides set user_id = '${stranger}' where id = '${g}'`);
  assert.equal((await q(`select user_id from guides where id = '${g}'`))[0].user_id, guide);
  // гид как турист пишет в свою бронь, где гида ещё нет
  const own = await book(guide, "GUIDE01", "T1", 6);
  assert.equal((await say(guide, own, "привет"))[0].from_agency, false);
  await as(guide, "select delete_my_account()");
  assert.equal((await q(`select user_id from guides where id = '${g}'`))[0].user_id, null);
  const id = await book(tourist, "CONFIRM", "T1", 7);
  const row = await as(owner, `update booking_requests set status = 'confirmed', guide_id = '${g}' where id = '${id}' returning status`);
  assert.equal(row[0].status, "confirmed");
});

test("отзыв — только после поездки, имя из профиля", async () => {
  const review = (uid) => as(uid, "insert into tour_reviews (tour_id, rating, body, author_name) values ('T1', 5, 'хорошо', 'Чужое имя') returning author_name");
  await assert.rejects(review(stranger), /row-level security/);
  const id = await book(tourist, "REVIEW1", "T1", 8);
  await assert.rejects(review(tourist), /row-level security/);
  await as(owner, `update booking_requests set status = 'confirmed' where id = '${id}'`);
  await assert.rejects(review(tourist), /row-level security/); // поездка ещё впереди
  const done = () => as(owner, `update booking_requests set status = 'done' where id = '${id}'`);
  await assert.rejects(done(), /not over yet/);
  await db.exec(`update booking_requests set date = current_date - 1 where id = '${id}'`);
  await done();
  await db.exec(`update profiles set name = 'Айжан' where id = '${tourist}'`);
  assert.equal((await review(tourist))[0].author_name, "Айжан");
  // свой тур не оценить: владелец забронировал его сам у себя
  const own = await book(owner, "SELF001", "T1", 8);
  await as(owner, `update booking_requests set status = 'confirmed' where id = '${own}'`);
  await db.exec(`update booking_requests set date = current_date - 1 where id = '${own}'`);
  await assert.rejects(review(owner), /own tour/);
});

test("не больше 30 сообщений в минуту", async () => {
  const id = await book(tourist, "SPAM001", "T1", 13);
  await db.exec("delete from booking_messages");
  for (let i = 0; i < 30; i++) await say(tourist, id, `${i}`);
  await assert.rejects(say(tourist, id, "ещё"), /rate_limited/);
  assert.equal((await say(owner, id, "ответ")).length, 1); // другому человеку не мешает
  await db.exec("update booking_messages set created_at = now() - interval '2 minutes'");
  assert.equal((await say(tourist, id, "через минуту")).length, 1);
  await db.exec("delete from booking_messages");
});

test("счета оплаты из приложения не видны", async () => {
  await assert.rejects(as(tourist, "select * from payment_attempts"), /permission denied/);
});

test("тур без кабинета: заявку ведёт админ", async () => {
  const id = await book(tourist, "LEAD001", "LEAD");
  await say(tourist, id, "вопрос");
  assert.equal((await as(admin, `select * from booking_events where booking_id = '${id}' and kind = 'guide_message'`)).length, 1);
  assert.equal((await say(admin, id, "ответ"))[0].from_agency, true);
  assert.equal((await as(stranger, `update booking_requests set status = 'confirmed' where id = '${id}' returning id`)).length, 0);
  assert.equal((await as(admin, `update booking_requests set status = 'confirmed' where id = '${id}' returning id`)).length, 1);
  // в брони агентства админ не вмешивается
  const other = await book(tourist, "AGENCY1", "T1", 9);
  assert.equal((await as(admin, `update booking_requests set status = 'declined' where id = '${other}' returning id`)).length, 0);
});

test("удалённое и изменённое сообщение меняется и в колокольчике", async () => {
  const id = await book(tourist, "DELETE1", "T1", 10);
  const m = (await say(tourist, id, "секрет"))[0].id;
  const texts = async () => (await q(`select payload ->> 'text' t from booking_events where booking_id = '${id}' and kind = 'message'`)).map((r) => r.t);
  await as(tourist, `select edit_booking_message('${m}', 'правка')`);
  assert.deepEqual(await texts(), ["правка"]);
  await assert.rejects(as(stranger, `select delete_booking_message('${m}')`), /cannot delete/);
  await as(tourist, `select delete_booking_message('${m}')`);
  assert.deepEqual(await texts(), []);
});

test("оплата включена: контакты агентства — только после оплаты брони", async () => {
  await db.exec(`update agencies set phone = '+996700000000' where id = '${agency}'`);
  const id = await book(tourist, "FEE0001", "T1", 12);
  await as(owner, `update booking_requests set status = 'confirmed' where id = '${id}'`);
  const phone = async () => (await as(tourist, `select my_trip('${id}') t`))[0].t.agency.phone;
  const live = (v) => db.exec(`create or replace function public.payments_live() returns boolean language sql immutable as 'select ${v}'`);
  assert.equal(await phone(), "+996700000000"); // оплата выключена — как раньше
  await live(true);
  assert.equal(await phone(), null);
  // сам себе «оплачено» турист поставить не может
  await assert.rejects(as(tourist, `update booking_requests set paid_at = now() where id = '${id}'`), /permission denied/);
  await db.exec(`update booking_requests set paid_at = now() where id = '${id}'`);
  assert.equal(await phone(), "+996700000000");
  // оплаченную агентство само не отменяет — сначала возврат денег, отменяет админ на сервере
  await assert.rejects(as(owner, `update booking_requests set status = 'cancelled' where id = '${id}'`), /refund first/);
  // отменяет админ: узнают и агентство, и турист; второй раз — нечего
  await assert.rejects(as(owner, `select admin_cancel_paid('${id}')`), /not admin/);
  await db.exec("delete from booking_events");
  const cancel = async () => (await as(admin, `select admin_cancel_paid('${id}') ok`))[0].ok;
  assert.equal(await cancel(), true);
  assert.equal(await cancel(), false);
  const told = await q(`select to_user, to_agency from booking_events where booking_id = '${id}' and kind = 'cancelled'`);
  assert.deepEqual(told.map((e) => e.to_user || e.to_agency).sort(), [agency, tourist].sort());
  await live(false);
});

test("возврат: одна просьба на платёж, отмечает только админ", async () => {
  const id = await book(tourist, "REFUND1", "T1", 14);
  const ask = () => q(`insert into booking_events (booking_id, to_user, kind, payload) values ('${id}', '${admin}', 'refund', '{"payment":"p9"}')`);
  await ask();
  await assert.rejects(ask(), /booking_events_refund_once/);
  await assert.rejects(as(tourist, "select admin_refund_done('p9')"), /not admin/);
  const done = async () => (await as(admin, "select admin_refund_done('p9') ok"))[0].ok;
  assert.equal(await done(), true);
  assert.equal(await done(), false);
  await assert.rejects(ask(), /booking_events_refund_once/); // запоздалый повтор не вернёт просьбу
});

test("повтор сообщения с тем же id не создаёт второго", async () => {
  const id = await book(tourist, "RETRY01", "T1", 15);
  const mid = "11111111-1111-4111-8111-111111111111";
  const send = () => as(tourist, `insert into booking_messages (id, booking_id, body) values ('${mid}', '${id}', 'раз') returning id`);
  assert.equal((await send())[0].id, mid);
  await assert.rejects(send(), /booking_messages_pkey/);
  assert.equal((await as(tourist, `select id from booking_messages where booking_id = '${id}'`)).length, 1);
});

test("жалоба: только на чужое и видимое, читает и разбирает только админ", async () => {
  const id = await book(tourist, "REPORT1", "T1", 16);
  const m = (await say(owner, id, "плохое слово"))[0].id;
  const report = (uid, kind, target, reason = "abuse") => as(uid, `select report_content('${kind}', '${target}', '${reason}')`);
  await assert.rejects(report(stranger, "message", m), /not_found/); // чужой чат
  await assert.rejects(report(owner, "message", m), /not_found/); // своё сообщение
  await assert.rejects(report(tourist, "message", m, "что угодно"), /reports_reason_check/);
  await assert.rejects(report(tourist, "nearby", stranger), /not_found/); // не виден и не писал
  await report(tourist, "message", m);
  await report(tourist, "message", m); // второе нажатие — та же жалоба
  assert.equal((await as(tourist, "select * from reports")).length, 0);
  await assert.rejects(as(tourist, `insert into reports (kind, target_id, reason, body) values ('review', '${m}', 'spam', 'x')`), /permission denied/);
  const [r, ...more] = await as(admin, "select * from reports");
  assert.equal(more.length, 0);
  assert.deepEqual([r.offender_id, r.body, r.context], [owner, "плохое слово", "REPORT1"]);
  await assert.rejects(as(tourist, `select resolve_report('${r.id}', true)`), /not admin/);
  const resolve = async () => (await as(admin, `select resolve_report('${r.id}', true) ok`))[0].ok;
  assert.equal(await resolve(), true);
  assert.equal(await resolve(), false);
  assert.equal((await q(`select body from booking_messages where id = '${m}'`))[0].body, "—");
});

test("жалоба на «туриста рядом» хранит копию его сообщений", async () => {
  for (const uid of [tourist, stranger]) await as(uid, "insert into nearby_presence (lat, lng, until) values (40, 72, now())");
  await as(stranger, `insert into nearby_messages (to_id, body) values ('${tourist}', 'спам раз')`);
  await as(stranger, `insert into nearby_messages (to_id, body) values ('${tourist}', 'спам два')`);
  await as(tourist, `select report_content('nearby', '${stranger}', 'spam')`);
  const [r] = await as(admin, "select * from reports where kind = 'nearby'");
  assert.match(r.body, /спам раз\nспам два$/);
  await as(admin, `select resolve_report('${r.id}', true)`);
  assert.equal((await q(`select 1 from nearby_messages where from_id = '${stranger}'`)).length, 0);
  await db.exec("delete from nearby_presence");
});

test("аккаунт с оплаченной поездкой впереди не удалить, после поездки — можно", async () => {
  const id = await book(stranger, "PAIDACC", "T1", 5);
  await as(owner, `update booking_requests set status = 'confirmed' where id = '${id}'`);
  await db.exec(`update booking_requests set paid_at = now() where id = '${id}'`);
  await assert.rejects(as(stranger, "select delete_my_account()"), /paid_booking/);
  await db.exec(`update booking_requests set date = current_date - 2 where id = '${id}'`);
  await as(stranger, "select delete_my_account()");
  assert.equal((await q(`select 1 from auth.users where id = '${stranger}'`)).length, 0);
});

test("счётчик непрочитанных в my_trip не считает удалённые", async () => {
  const id = await book(tourist, "UNREAD1", "T1", 11);
  const unread = async () => (await as(tourist, `select my_trip('${id}') t`))[0].t.unread;
  const m = (await say(owner, id, "раз"))[0].id;
  await say(owner, id, "два");
  assert.equal(await unread(), 2);
  await as(owner, `select delete_booking_message('${m}')`);
  assert.equal(await unread(), 1);
});

test("цена изменилась, пока форма открыта: бронь не уходит со старой суммой", async () => {
  const send = (code, total) =>
    as(tourist, `insert into booking_requests (code, tour_id, date, guests, name, contact, total_usd) values ('${code}', 'T1', current_date + 40, 2, 'Имя', 'контакт', ${total}) returning total_usd`);
  await assert.rejects(send("PRICE01", 18), /price_changed/);
  assert.equal(Number((await send("PRICE02", 20))[0].total_usd), 20);
});

test("вчерашний по Ошу день не забронировать", async () => {
  await assert.rejects(
    as(tourist, "insert into booking_requests (code, tour_id, date, guests, name, contact) values ('YESTERD', 'T1', (now() at time zone 'Asia/Bishkek')::date - 1, 1, 'Имя', 'контакт')"),
    /bad date/,
  );
});

test("удалил аккаунт: будущая заявка отменена, агентство знает, имени и контакта нет", async () => {
  const uid = (await q("insert into auth.users (email) values ('gone@x.kg') returning id"))[0].id;
  const id = await book(uid, "GONE001", "T1", 6);
  const lead = await book(uid, "GONE002", "LEAD", 6);
  await as(uid, "select delete_my_account()");
  const rows = await q(`select status, name, contact, user_id from booking_requests where id in ('${id}', '${lead}')`);
  for (const r of rows) assert.deepEqual(r, { status: "cancelled", name: "Аккаунт удалён", contact: "удалён", user_id: null });
  assert.equal((await q(`select 1 from booking_events where booking_id = '${id}' and to_agency = '${agency}' and kind = 'cancelled'`)).length, 1);
  assert.equal((await q(`select 1 from booking_events where booking_id = '${lead}' and (payload ? 'name' or payload ? 'contact')`)).length, 0);
});

test("app_config: читают все, менять нельзя; «рядом» выключается с сервера", async () => {
  assert.deepEqual(await as(tourist, "select min_version, nearby_on from app_config"), [{ min_version: "1.0.0", nearby_on: true }]);
  await assert.rejects(as(tourist, "update app_config set nearby_on = false"), /permission denied/);
  await as(tourist, "insert into nearby_presence (lat, lng, until) values (40, 72, now())");
  const visible = async () => (await as(tourist, "select nearby_visible() v"))[0].v;
  assert.equal(await visible(), true);
  await db.exec("update app_config set nearby_on = false");
  assert.equal(await visible(), false);
  await db.exec("update app_config set nearby_on = true; delete from nearby_presence");
});

// ── города ─────────────────────────────────────────────────────
const tourIn = async (uid, regions, status = "review") =>
  (await as(uid, `insert into tours (agency_id, title, type, category, place, duration, price, lat, lng, status${regions ? ", regions" : ""})
    values ('${agency}', 'Тур по городам', 'x', 'tours', 'Ош', '2', 10, 40, 72, '${status}'${regions ? `, '${regions}'` : ""}) returning id, status, regions, city_id`))[0];
const city = (id, status) => db.exec(`update cities set status = '${status}' where id = '${id}'`);
const setTour = async (uid, id, set) => (await as(uid, `update tours set ${set} where id = '${id}' returning status, regions`))[0];
const serve = (list) => as(owner, `update agencies set service_regions = '${list}' where id = '${agency}' returning status, verified`);
const seen = async (id) => (await as(tourist, `select id from tours where id = '${id}'`)).length === 1;

test("всё, что было до городов, — Ош; старая версия создаёт тур без города", async () => {
  assert.deepEqual(await q("select distinct regions, city_id from tours"), [{ regions: ["osh"], city_id: "osh" }]);
  assert.deepEqual(await q(`select city_id, service_regions from agencies where id = '${agency}'`), [{ city_id: "osh", service_regions: ["osh"] }]);
  const t = await tourIn(owner);
  assert.deepEqual([t.status, t.regions], ["review", ["osh"]]);
  const lead = await q("insert into tours (title, type, category, place, duration, price, lat, lng) values ('Без агентства', 'x', 'tours', 'Ош', '2', 1, 40, 72) returning regions");
  assert.deepEqual(lead[0].regions, ["osh"]);
});

test("битый путь тура не принимается", async () => {
  for (const bad of ["{mars}", "{osh,osh}", "{osh,NULL}", "{alay,osh}", "{{osh,bishkek}}", "[2:2]={osh}"]) await assert.rejects(tourIn(owner, bad), /bad_regions/, bad);
  assert.deepEqual((await tourIn(owner, "{osh,alay,bishkek}")).regions, ["osh", "alay", "bishkek"]);
  await assert.rejects(setTour(owner, (await tourIn(owner)).id, "regions = '{}'"), /bad_regions/);
});

test("агентство добавляет город само, но не закрытый; одобрение не сбрасывается", async () => {
  await city("bishkek", "off");
  await assert.rejects(serve("{osh,bishkek}"), /city_closed/);
  await assert.rejects(serve("{osh,alay}"), /bad_regions/);
  await assert.rejects(serve("{bishkek}"), /bad_regions/); // базовый город остаётся в списке
  await assert.rejects(tourIn(owner, "{bishkek}"), /agency_city/);
  await city("bishkek", "agency");
  assert.equal((await serve("{osh,bishkek}"))[0].status, "approved");
  assert.equal((await tourIn(owner, "{bishkek}")).status, "review");
  await assert.rejects(serve("{osh}"), /city_has_tours/);
  // новое агентство с закрытым городом
  await assert.rejects(as(tourist, `insert into agencies (name, owner_user_id, city_id, service_regions) values ('Нарын', '${tourist}', 'naryn', '{naryn}')`), /city_closed/);
});

test("тур не попадает в город без модерации", async () => {
  const { id } = await tourIn(owner, "{osh}");
  await setTour(admin, id, "status = 'published'");
  await setTour(owner, id, "status = 'hidden'");
  assert.equal((await setTour(owner, id, "status = 'review'")).status, "published"); // ошский вернулся сразу, как раньше
  assert.equal((await setTour(owner, id, "regions = '{osh,bishkek}'")).status, "review"); // смена пути — проверка
  await setTour(admin, id, "status = 'published'");
  await setTour(owner, id, "status = 'hidden'");
  await setTour(owner, id, "regions = '{bishkek}'");
  assert.equal((await setTour(owner, id, "status = 'review'")).status, "review");
  // город убрали, пока тур скрыт, — назад он не вернётся
  await setTour(admin, id, "status = 'published'");
  await setTour(owner, id, "status = 'hidden'");
  await db.exec(`delete from tours where city_id = 'bishkek' and id <> '${id}'`);
  await serve("{osh}");
  await assert.rejects(setTour(owner, id, "status = 'review'"), /agency_city/);
  await serve("{osh,bishkek}");
});

test("закрытый город: тура не видно и не забронировать, своя бронь цела", async () => {
  const { id } = await tourIn(owner, "{bishkek}");
  await setTour(admin, id, "status = 'published'");
  assert.equal(await seen(id), false); // город открыт только агентствам
  await assert.rejects(book(tourist, "CITY001", id), /tour not available/);
  await city("bishkek", "open");
  assert.equal(await seen(id), true);
  const other = (await tourIn(owner, "{bishkek}")).id;
  await setTour(admin, other, "status = 'published'");
  await book(tourist, "CITY002", id);
  await city("bishkek", "off");
  assert.deepEqual([await seen(id), await seen(other)], [true, false]); // первый — тур своей брони
  assert.equal((await setTour(owner, id, "status = 'hidden'")).status, "hidden");
  assert.equal((await setTour(admin, other, "status = 'rejected'")).status, "rejected");
  // межрегиональный виден, пока открыт хоть один город пути
  const long = (await tourIn(owner, "{osh,alay,bishkek}")).id;
  await setTour(admin, long, "status = 'published'");
  assert.equal(await seen(long), true);
});

test("места города одним ответом; пишет только сервер", async () => {
  await db.exec(`insert into places (id, city_id, cat, name, lat, lng, info, published) values
    ('n1', 'naryn', 'cafe', 'Кафе', 42.8, 74.6, '{"hours":"24/7"}', true), ('n2', 'naryn', 'cafe', 'Закрылось', 42.8, 74.6, '{}', false)`);
  assert.deepEqual((await as(tourist, "select city_places('naryn') p"))[0].p, { version: 0, list: [{ id: "n1", cat: "cafe", name: "Кафе", lat: 42.8, lng: 74.6, hours: "24/7" }] });
  // выгрузка Бишкека (scripts/fetch-places.mjs) легла целиком и подняла версию
  const [{ p }] = await as(tourist, "select city_places('bishkek') p");
  assert.equal(p.version, 1);
  assert.ok(p.list.length > 2000 && p.list.every((x) => x.id && x.cat && x.lat > 42.7 && x.lat < 43 && x.lng > 74.4 && x.lng < 74.8));
  for (const t of ["cities", "places", "routes"]) await assert.rejects(as(tourist, `delete from ${t}`), /permission denied/);
});

test("у гостя и вошедшего нет truncate, trigger и references ни на одной таблице", async () => {
  const bad = await q(`select table_name, grantee, privilege_type from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon','authenticated') and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')`);
  assert.deepEqual(bad, []);
});
