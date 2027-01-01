// Схема, миграции и права базы в Postgres прямо в node (PGlite), без сети: npm test
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { bookingFeeUsd } from "../src/booking-fee.js";
import { groupLimit } from "../src/group-limit.js";
import { tourLength } from "../src/tour-plan.js";
import { SELF_TOURS } from "../src/selfTours.js";
import { fromWalk, toWalk } from "../src/agency/walk-form.js";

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
// подтвердить как агентство; гид у каждой брони свой, чтобы тесты не мешали друг другу
const newGuide = async () => (await q(`insert into guides (agency_id, name) values ('${agency}', 'Гид') returning id`))[0].id;
const confirm = async (id, g) =>
  (await as(owner, `update booking_requests set status = 'confirmed', guide_id = '${g || (await newGuide())}' where id = '${id}' returning status`))[0].status;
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

// заявки прошлых тестов не считаются в лимит «слишком часто» (booking_rate_limit)
beforeEach(() => db.exec("update booking_requests set created_at = created_at - interval '2 days'"));

test("агентство создаёт тур, но само не публикует", async () => {
  const add = (status, price = 10) =>
    as(owner, `insert into tours (agency_id, title, type, category, place, duration, price, lat, lng, status, images, meeting, description) values ('${agency}', 'Новый тур', 'x', 'tours', 'Ош', '2', ${price}, 40, 72, '${status}', '{a.jpg}', 'у ворот', 'описание') returning status, published`);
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
  await confirm(id);
  await assert.rejects(review(tourist), /row-level security/); // поездка ещё впереди
  const done = () => as(owner, `update booking_requests set status = 'done' where id = '${id}'`);
  await assert.rejects(done(), /not over yet/);
  await db.exec(`update booking_requests set date = current_date - 1 where id = '${id}'`);
  await done();
  await db.exec(`update profiles set name = 'Айжан' where id = '${tourist}'`);
  assert.equal((await review(tourist))[0].author_name, "Айжан");
  // свой тур не оценить: владелец забронировал его сам у себя
  const own = await book(owner, "SELF001", "T1", 8);
  await confirm(own);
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

test("сверка оплат: берёт неоплаченные счета, каждый — не чаще срока, из приложения её не позвать", async () => {
  const claim = async () => (await db.query("select * from pay_sweep_claim() order by payment_id")).rows.map((r) => r.payment_id);
  const bill = async (code, days, minutes, paid) => {
    const id = await book(tourist, code, "T1", days);
    await db.exec(`insert into payment_attempts (booking_id, url, amount, currency, payment_id, created_at) values ('${id}', 'u', 1, 'KGS', '${code}', now() - interval '${minutes} minutes')`);
    if (paid) await db.exec(`set session_replication_role = replica; update booking_requests set paid_at = now() where id = '${id}'; set session_replication_role = origin`);
  };
  await bill("SWEEP001", 101, 5); // только что выставлен — человек ещё платит
  await bill("SWEEP002", 102, 20);
  await bill("SWEEP003", 103, 20, true);
  await bill("SWEEP004", 104, 4 * 24 * 60); // старше трёх суток
  assert.deepEqual(await claim(), ["SWEEP002"]);
  assert.deepEqual(await claim(), []);
  await db.exec("update payment_attempts set checked_at = now() - interval '11 minutes'");
  assert.deepEqual(await claim(), ["SWEEP002"]);
  await assert.rejects(as(tourist, "select * from pay_sweep_claim()"), /permission denied/);
  await assert.rejects(as(tourist, "select pay_sweep_due()"), /permission denied/);
  await db.exec("delete from payment_attempts; set session_replication_role = replica; delete from booking_requests where code like '%SWEEP%'; set session_replication_role = origin");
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

test("«Подобрать гида»: карточка в каждом открытом городе на 12 языках, заявка без цены уходит админу", async () => {
  const cards = await q("select * from tours where id like 'guide-%' and published");
  assert.deepEqual(cards.map((c) => c.id).sort(), (await q("select 'guide-' || id as id from cities where status = 'open'")).map((c) => c.id).sort());
  for (const c of cards) {
    assert.match(c.images[0], /^https:\/\/upload\.wikimedia\.org\//);
    assert.equal(Object.keys(c.i18n).length, 11, c.id);
    for (const [lang, x] of Object.entries({ ru: c, ...c.i18n })) {
      for (const k of ["type", "title", "place", "description", "meeting"]) assert.ok(x[k], `${c.id} ${lang}: ${k}`);
      assert.ok(x.title.endsWith(x.place) && x.includes.length === 1 && x.highlights.length === 3, `${c.id} ${lang}`);
      assert.match(x.highlights[2], /CC|License/, `${c.id} ${lang}: автор фото`);
    }
  }
  const id = await book(tourist, "FINDGD1", "guide-bishkek", 200);
  assert.deepEqual(await q(`select agency_id, total_usd, fee_kgs, status from booking_requests where id = '${id}'`), [{ agency_id: null, total_usd: null, fee_kgs: null, status: "pending" }]);
  assert.equal((await as(admin, `select 1 from booking_events where booking_id = '${id}' and kind = 'lead'`)).length, 1);
  assert.equal((await as(admin, `update booking_requests set status = 'confirmed' where id = '${id}' returning id`)).length, 1);
  await db.exec(`delete from booking_requests where id = '${id}'`); // ниже тест удаляет туры Бишкека
  // без цены — только эти карточки
  await assert.rejects(db.exec("insert into tours (id, title, type, category, place, duration, lat, lng, status) values ('X1', 'x', 'x', 'tours', 'Ош', '2', 40, 72, 'published')"), /tours_price_required/);
  await assert.rejects(as(owner, `insert into tours (id, agency_id, title, type, category, place, duration, lat, lng, status, images, meeting, description) values ('guide-x', '${agency}', 'x', 'x', 'tours', 'Ош', '2', 40, 72, 'review', '{a.jpg}', 'm', 'd')`), /tours_price_required/);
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
  await confirm(id);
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
  await confirm(id);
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

test("my_trips: все свои ближайшие подтверждённые поездки разом, чужих и прошедших нет", async () => {
  const [near, past, waiting] = [await book(tourist, "TRIPS01", "T1", 21), await book(tourist, "TRIPS02", "T1", 22), await book(tourist, "TRIPS03", "T1", 23)];
  await confirm(near);
  await confirm(past);
  await db.exec(`update booking_requests set date = current_date - 3 where id = '${past}'`);
  const trips = async (uid) => (await as(uid, "select my_trips() t"))[0].t;
  const mine = await trips(tourist);
  assert.deepEqual(mine[near], (await as(tourist, `select my_trip('${near}') t`))[0].t);
  assert.equal(past in mine || waiting in mine, false);
  assert.deepEqual(await trips(owner), {});
  assert.equal((await q("select has_function_privilege('anon', 'my_trips()', 'execute') ok"))[0].ok, false);
  await db.exec("delete from booking_requests where code like 'TRIPS%'");
});

test("agency_unread: агентство видит число новых сообщений туриста, чужие — ничего", async () => {
  const id = await book(tourist, "NEWMSG1", "T1", 24);
  const lead = await book(tourist, "NEWMSG2", "LEAD", 24);
  await say(tourist, id, "раз");
  await say(tourist, id, "два");
  await say(owner, id, "ответ"); // своё не считается
  await say(tourist, lead, "без кабинета");
  const unread = async (uid, a) => (await as(uid, `select agency_unread(${a ? `'${a}'` : "null"}) u`))[0].u;
  assert.equal((await unread(owner, agency))[id], 2);
  assert.equal(lead in (await unread(owner, agency)), false);
  assert.deepEqual(await unread(tourist, agency), {});
  assert.deepEqual(await unread(stranger, agency), {});
  assert.deepEqual(await unread(owner, null), {});
  assert.equal((await unread(admin, null))[lead], 1);
  await as(owner, `select mark_chat_read('${id}')`);
  assert.equal(id in (await unread(owner, agency)), false);
  assert.equal((await q("select has_function_privilege('anon', 'agency_unread(uuid)', 'execute') ok"))[0].ok, false);
  await db.exec("delete from booking_requests where code like 'NEWMSG%'");
});

test("просмотры и заявки тура видит своё агентство; напоминание о заявке — через час", async () => {
  const stats = async (uid) => (await as(uid, `select agency_tour_stats('${agency}', 30) s`))[0].s;
  const was = (await stats(owner)).T1;
  await as(tourist, "select track_event('tour_view', 'T1', 'web')");
  const id = await book(tourist, "STATS01", "T1", 26);
  const now = (await stats(owner)).T1;
  assert.deepEqual([now.view - was.view, now.created - was.created], [1, 1]);
  assert.deepEqual(await stats(stranger), {});
  assert.equal((await q("select has_function_privilege('anon', 'agency_tour_stats(uuid, int)', 'execute') ok"))[0].ok, false);

  const reminders = async () => {
    await q("select remind_stale_bookings()");
    return (await q(`select count(*)::int n from booking_events where booking_id = '${id}' and kind = 'reminder'`))[0].n;
  };
  const day = (await q("select extract(hour from now() at time zone 'Asia/Bishkek') between 8 and 21 ok"))[0].ok; // ночью не будим
  assert.equal(await reminders(), 0);
  await db.exec(`alter table booking_requests disable trigger user; update booking_requests set created_at = now() - interval '61 minutes' where id = '${id}'; alter table booking_requests enable trigger user;`);
  assert.equal(await reminders(), day ? 1 : 0);
  assert.equal(await reminders(), day ? 1 : 0); // второе — только через 18 часов
  await db.exec("delete from booking_requests where code = 'STATS01'");
});

test("«рядом»: видят только видимые, заблокированный не видит и не пишет", async () => {
  const seen = async (uid) => (await as(uid, "select user_id from nearby_presence")).map((r) => r.user_id).sort();
  const write = (from, to) => as(from, `insert into nearby_messages (to_id, body) values ('${to}', 'привет')`);
  const show = (uid) => as(uid, "insert into nearby_presence (lat, lng, until) values (40, 72, now() + interval '10 minutes')");
  await show(tourist);
  assert.deepEqual(await seen(owner), []);
  await assert.rejects(write(owner, tourist), /row-level security/);
  await show(owner);
  assert.deepEqual(await seen(owner), [tourist, owner].sort());
  await write(owner, tourist);
  assert.equal((await as(tourist, "select 1 from nearby_messages")).length, 1);
  assert.equal((await as(admin, "select 1 from nearby_messages")).length, 0);
  await as(tourist, `insert into nearby_blocks (blocked_id) values ('${owner}')`);
  assert.deepEqual(await seen(owner), [owner]);
  await assert.rejects(write(owner, tourist), /row-level security/);
  await db.exec("delete from nearby_blocks; delete from nearby_messages; delete from nearby_presence");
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
  (await as(uid, `insert into tours (agency_id, title, type, category, place, duration, price, lat, lng, status, images, meeting, description${regions ? ", regions" : ""})
    values ('${agency}', 'Тур по городам', 'x', 'tours', 'Ош', '2', 10, 40, 72, '${status}', '{a.jpg}', 'у ворот', 'описание'${regions ? `, '${regions}'` : ""}) returning id, status, regions, city_id`))[0];
const city = (id, status) => db.exec(`update cities set status = '${status}' where id = '${id}'`);
const setTour = async (uid, id, set) => (await as(uid, `update tours set ${set} where id = '${id}' returning status, regions`))[0];
const serve = (list) => as(owner, `update agencies set service_regions = '${list}' where id = '${agency}' returning status, verified`);
const seen = async (id) => (await as(tourist, `select id from tours where id = '${id}'`)).length === 1;

test("всё, что было до городов, — Ош; старая версия создаёт тур без города", async () => {
  assert.deepEqual(await q("select distinct regions, city_id from tours where id not like 'guide-%'"), [{ regions: ["osh"], city_id: "osh" }]);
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
  await city("naryn", "off");
  await assert.rejects(as(tourist, `insert into agencies (name, owner_user_id, city_id, service_regions) values ('Нарын', '${tourist}', 'naryn', '{naryn}')`), /city_closed/);
  await city("naryn", "open");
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
  assert.equal((await setTour(admin, other, "status = 'rejected', reject_reason = 'нет'")).status, "rejected");
  // межрегиональный виден, пока открыт хоть один город пути
  const long = (await tourIn(owner, "{osh,alay,bishkek}")).id;
  await setTour(admin, long, "status = 'published'");
  assert.equal(await seen(long), true);
});

test("места города одним ответом; пишет только сервер", async () => {
  await db.exec(`insert into places (id, city_id, cat, name, lat, lng, info, published) values
    ('n1', 'alay', 'cafe', 'Кафе', 42.8, 74.6, '{"hours":"24/7"}', true), ('n2', 'alay', 'cafe', 'Закрылось', 42.8, 74.6, '{}', false)`);
  assert.deepEqual((await as(tourist, "select city_places('alay') p"))[0].p, { version: 0, list: [{ id: "n1", cat: "cafe", name: "Кафе", lat: 42.8, lng: 74.6, hours: "24/7" }] });
  // выгрузка Бишкека (scripts/fetch-places.mjs) легла целиком и подняла версию
  const [{ p }] = await as(tourist, "select city_places('bishkek') p");
  assert.equal(p.version, 1);
  assert.ok(p.list.length > 2000 && p.list.every((x) => x.id && x.cat && x.lat > 42.7 && x.lat < 43 && x.lng > 74.4 && x.lng < 74.8));
  // области: места легли целиком, в чужие рамки не попали
  const { rows } = await db.query("select c.id, count(p.id)::int n, bool_and(p.lng between c.bbox[1] and c.bbox[3] and p.lat between c.bbox[2] and c.bbox[4]) inside from cities c join places p on p.city_id = c.id where c.default_zoom = 7 group by c.id");
  assert.equal(rows.length, 6);
  for (const r of rows) assert.ok(r.n > 150 && r.inside, r.id);
  for (const t of ["cities", "places", "routes"]) await assert.rejects(as(tourist, `delete from ${t}`), /permission denied/);
});

test("у гостя и вошедшего нет truncate, trigger и references ни на одной таблице", async () => {
  const bad = await q(`select table_name, grantee, privilege_type from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon','authenticated') and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')`);
  assert.deepEqual(bad, []);
});

// ── правила брони ──────────────────────────────────────────────
const setStatus = (uid, id, st) => as(uid, `update booking_requests set status = '${st}' where id = '${id}' returning status`);

test("из конечного статуса заявку не вернуть — ни агентству, ни админу", async () => {
  const g = await newGuide();
  for (const [i, st] of ["cancelled", "declined", "expired", "done"].entries()) {
    const id = await book(tourist, `FINAL0${i}`, "T1", 50 + i);
    await db.exec(`update booking_requests set status = '${st}' where id = '${id}'`);
    for (const to of ["pending", "confirmed", "cancelled", "done"].filter((x) => x !== st)) await assert.rejects(setStatus(owner, id, to), /bad status change/, `${st} → ${to}`);
    await assert.rejects(confirm(id, g), /bad status change/);
    const lead = await book(tourist, `FINLD0${i}`, "LEAD", 50 + i);
    await db.exec(`update booking_requests set status = '${st}' where id = '${lead}'`);
    if (st !== "done") await assert.rejects(setStatus(admin, lead, "confirmed"), /bad status change/);
  }
});

test("вторая живая заявка на тот же тур и день не проходит", async () => {
  await book(tourist, "TWICE01", "T1", 60);
  await assert.rejects(book(tourist, "TWICE02", "T1", 60), /booking_no_dup/);
});

test("в группу к одному гиду не подтвердить больше людей, чем мест", async () => {
  await db.exec(`insert into tours (id, agency_id, title, type, category, place, duration, price, lat, lng, status, group_size) values ('SEATS', '${agency}', 'Тур', 'x', 'tours', 'Ош', '2 часа', 10, 40, 72, 'published', 'до 10 человек')`);
  const g = await newGuide();
  const ask = async (uid, code, guests) =>
    (await as(uid, `insert into booking_requests (code, tour_id, date, guests, name, contact) values ('${code}', 'SEATS', current_date + 80, ${guests}, 'Имя', 'контакт') returning id`))[0].id;
  const at = (id, guideId, time) => as(owner, `update booking_requests set status = 'confirmed', guide_id = '${guideId}', meet_at = (date + time '${time}') at time zone 'Asia/Bishkek' where id = '${id}'`);
  const [six, four, five] = [await ask(tourist, "SEATS01", 6), await ask(owner, "SEATS02", 4), await ask(admin, "SEATS03", 5)];
  await at(six, g, "09:00");
  await assert.rejects(at(five, g, "09:00"), /group_full/);
  await assert.rejects(at(five, g, "10:00"), /group_full/); // время чуть другое — гид всё равно ведёт одну группу
  await at(four, g, "09:00"); // ровно 10
  await at(five, g, "15:00"); // после обеда — другая группа
  await assert.rejects(at(five, g, "09:00"), /group_full/); // перенос в полную группу
  await at(five, await newGuide(), "09:00"); // второй гид — ещё 10 мест
  await at(six, g, "09:00"); // повторное сохранение полной группе не мешает
});

test("день закрыт, только когда гостей не возьмёт ни один гид", async () => {
  // своё агентство: гиды прошлых тестов не мешают
  const [boss, p1, p2, p3, p4, p5] = (await q("insert into auth.users (email) values ('b@x.kg'), (null), (null), (null), (null), (null) returning id")).map((r) => r.id);
  const firm = (await q(`insert into agencies (name, owner_user_id, status, inn) values ('Гиды', '${boss}', 'approved', '12345678901235') returning id`))[0].id;
  const tour = (id, duration, size = "до 10 человек") =>
    db.exec(`insert into tours (id, agency_id, title, type, category, place, duration, price, lat, lng, status, group_size) values ('${id}', '${firm}', '${id}', 'x', 'tours', 'Ош', '${duration}', 10, 40, 72, 'published', '${size}')`);
  await tour("DAY", "3 часа");
  await tour("LONG", "3 дня");
  await tour("FULL", "10 часов");
  const hire = async () => (await q(`insert into guides (agency_id, name) values ('${firm}', 'Гид') returning id`))[0].id;
  const day = async (n) => (await q(`select to_char(current_date + ${n}, 'YYYY-MM-DD') d`))[0].d;
  const days = async (id, times = "null") => (await q(`select tour_days('${id}', ${times}) d`))[0].d;
  let n = 0;
  const ask = async (uid, tourId, in_, guests, time) =>
    (await as(uid, `insert into booking_requests (code, tour_id, date, guests, name, contact, start_time) values ('BUSY${10 + n++}', '${tourId}', current_date + ${in_}, ${guests}, 'Имя', 'контакт', ${time ? `'${time}'` : "null"}) returning id`))[0].id;
  const take = (id, g, time) => as(boss, `update booking_requests set status = 'confirmed', guide_id = '${g}', meet_at = (date + time '${time}') at time zone 'Asia/Bishkek' where id = '${id}'`);
  const d100 = await day(100);

  await ask(p1, "DAY", 100, 10); // гидов в кабинете нет — дни открыты
  assert.deepEqual(await days("DAY"), {});
  const [g1, g2] = [await hire(), await hire()];
  await take(await ask(p2, "DAY", 100, 8), g1, "09:00"); // заявка без ответа (10 гостей) места не занимает
  assert.deepEqual(await days("DAY"), {}); // второй гид свободен целиком
  await take(await ask(p3, "DAY", 100, 7), g2, "09:00");
  assert.deepEqual(await days("DAY"), { [`${d100} `]: 3 }); // по 2 и 3 места: группу не делим
  await assert.rejects(ask(p4, "DAY", 100, 4), /day_full/);
  const three = await ask(p4, "DAY", 100, 3);

  // экран заявки: свои гиды с местами, чужому — ничего
  const list = async (uid, id, at = "null") => (await as(uid, `select booking_guides('${id}', ${at}) d`))[0].d;
  assert.deepEqual(await list(boss, three), { [g1]: { seats: 2, why: null }, [g2]: { seats: 3, why: null } });
  assert.deepEqual(await list(p2, three), {});

  // другой тур в тот же день: 3 часа + 10 часов гид не возьмёт, трёхдневный — тем более (и если он начался раньше)
  assert.equal((await days("FULL"))[`${d100} `], 0);
  const long = await days("LONG");
  for (const n of [98, 99, 100]) assert.equal(long[`${await day(n)} `], 0);
  assert.equal(long[`${await day(97)} `], undefined);
  await assert.rejects(ask(p4, "LONG", 99, 1), /day_full/);

  // время начала известно: мешает только пересечение
  assert.deepEqual(await days("DAY", "array['10:00','14:00']"), { [`${d100} 10:00`]: 0 });
  await assert.rejects(ask(p5, "DAY", 100, 1, "10:00"), /day_full/);

  // выходные: один гид — день открыт, оба — закрыт; трёхдневному мешает и выходной в середине
  const off = (g, n) => as(boss, `update guides set days_off = array[current_date + ${n}] where id = '${g}'`);
  await off(g1, 120);
  assert.equal((await days("DAY"))[`${await day(120)} `], undefined);
  await off(g2, 120);
  assert.equal((await days("DAY"))[`${await day(120)} `], 0);
  assert.equal((await days("LONG"))[`${await day(118)} `], 0);
  await db.exec(`update guides set active = false where id = '${g2}'; update guides set days_off = '{}' where id = '${g1}'`); // уволенный не считается
  assert.equal((await days("DAY"))[`${await day(120)} `], undefined);
  assert.equal((await days("DAY"))[`${d100} `], 2);
  const far = await ask(p4, "DAY", 120, 1);
  await off(g1, 120);
  assert.deepEqual(await list(boss, far, "now()"), { [g1]: { seats: 0, why: "off" } });
  await db.exec("update tours set status = 'hidden' where id = 'DAY'"); // снятый тур дней не показывает
  assert.deepEqual(await days("DAY"), {});
});

test("без гида и с занятым гидом не подтвердить", async () => {
  const tour = async (id, duration) => db.exec(`insert into tours (id, agency_id, title, type, category, place, duration, price, lat, lng, status) values ('${id}', '${agency}', 'Тур ${id}', 'x', 'tours', 'Ош', '${duration}', 10, 40, 72, 'published')`);
  await tour("H3", "3 часа");
  await tour("D3", "3 дня");
  const g = await newGuide();
  const at = (id, time) => as(owner, `update booking_requests set status = 'confirmed', guide_id = '${g}', meet_at = (date + time '${time}') at time zone 'Asia/Bishkek' where id = '${id}' returning status`);
  const first = await book(tourist, "GUIDE10", "H3", 70);
  await assert.rejects(setStatus(owner, first, "confirmed"), /guide_required/);
  await at(first, "10:00");
  const clash = await book(tourist, "GUIDE11", "T1", 70);
  await assert.rejects(at(clash, "12:00"), /guide_busy/);
  await at(clash, "13:00"); // встык можно
  await assert.rejects(as(owner, `update booking_requests set meet_at = meet_at - interval '1 hour' where id = '${clash}'`), /guide_busy/); // перенос тоже проверяется
  await at(await book(owner, "GUIDE12", "H3", 70), "10:00"); // вторая заявка в ту же группу
  const long = await book(tourist, "GUIDE13", "D3", 68);
  await assert.rejects(at(long, "09:00"), /guide_busy/); // трёхдневный накрывает
  // убрать гида или удалить его, пока поездка впереди, нельзя; после поездки — можно
  await assert.rejects(as(owner, `update booking_requests set guide_id = null where id = '${first}'`), /guide_required/);
  await assert.rejects(as(owner, `delete from guides where id = '${g}'`), /guide_has_trips/);
  await db.exec(`update booking_requests set date = current_date - 3, meet_at = null where guide_id = '${g}'`);
  await as(owner, `delete from guides where id = '${g}'`);
  assert.equal((await q(`select guide_id from booking_requests where id = '${first}'`))[0].guide_id, null);
  const g2 = await newGuide();
  await confirm(long, g2);
  await db.exec(`update booking_requests set date = current_date - 1 where id = '${long}'`);
  await assert.rejects(as(owner, `delete from guides where id = '${g2}'`), /guide_has_trips/); // трёхдневный ещё идёт
});

test("длительность и размер группы база понимает так же, как приложение", async () => {
  const days = [{ time: "", title: "День 1 — Ош" }, { time: "09:00", title: "Завтрак" }, { time: "", title: "День 2" }];
  for (const [d, plan] of [["120", []], ["1 h", []], ["1.5 часа", []], ["2,5 часа", []], ["45 мин", []], ["1 час 30 мин", []], ["3 дня", []], ["5 дней", []], ["4320", []], ["как пойдёт", []], ["2 часа", days], ["9 дней", days]]) {
    const [r] = (await db.query("select tour_minutes($1, $2::jsonb) m", [d, JSON.stringify(plan)])).rows;
    assert.equal(r.m, tourLength({ duration: d, itinerary: plan }), d);
  }
  for (const g of ["5", "до 10 человек", "6–8 человек", "до 10 человек, дети с 7 лет", "8 мест + 1 гид", "Up to 12, from age 7", "любая", "", null]) assert.equal((await db.query("select group_limit($1) n", [g])).rows[0].n, groupLimit(g), String(g));
});

test("заявка хранит курс и плату за бронь; больше группы не записать", async () => {
  await db.exec("update tours set group_size = 'до 4 человек' where id = 'LEAD'; update app_config set usd_to_kgs = 90");
  const send = (code, guests, days) => as(tourist, `insert into booking_requests (code, tour_id, date, guests, name, contact, fee_kgs, usd_to_kgs) values ('${code}', 'LEAD', current_date + ${days}, ${guests}, 'Имя', 'контакт', 1, 1) returning id, currency, usd_to_kgs::float rate, fee_kgs::float fee, payment_status, payment_ref`);
  await assert.rejects(send("GROUP01", 5, 80), /too_many_guests/);
  const [b] = await send("GROUP02", 4, 80);
  assert.deepEqual([b.currency, b.rate, b.fee, b.payment_status, b.payment_ref], ["USD", 90, 360, "none", null]); // свои цифры не подставить
  assert.equal(b.fee, Math.round(bookingFeeUsd(40, 90) * 90));
  assert.equal((await send("GROUP03", 1, 81))[0].fee, 150);
  await db.exec(`update app_config set usd_to_kgs = 100; update booking_requests set paid_at = now(), payment_id = 'p1' where id = '${b.id}'`);
  assert.deepEqual(await q(`select usd_to_kgs::int r, payment_status s, payment_ref p from booking_requests where id = '${b.id}'`), [{ r: 90, s: "paid", p: "p1" }]);
  await db.exec("update app_config set usd_to_kgs = 87.4");
});

// ── модерация ──────────────────────────────────────────────────
test("неполный тур не уходит на проверку, отказ — только с причиной", async () => {
  await assert.rejects(as(owner, `insert into tours (agency_id, title, type, category, place, duration, price, lat, lng, status) values ('${agency}', 'Пустой', 'x', 'tours', 'Ош', '2', 10, 40, 72, 'review')`), /tour_incomplete/);
  const { id } = await tourIn(owner);
  await assert.rejects(setTour(admin, id, "status = 'rejected'"), /reason_required/);
  await setTour(admin, id, "status = 'rejected', reject_reason = 'мало фото'");
  assert.equal((await as(owner, `select reject_reason from tours where id = '${id}'`))[0].reject_reason, "мало фото");
  await assert.rejects(as(admin, `update agencies set status = 'blocked' where id = '${agency}'`), /reason_required/);
});

test("пауза прячет тур и агентство, действующая поездка цела; снять её может только админ", async () => {
  const { id } = await tourIn(owner);
  await setTour(admin, id, "status = 'published'");
  const trip = await book(tourist, "PAUSE01", id, 20);
  await confirm(trip);
  const waiting = await book(tourist, "PAUSE03", id, 22);
  await db.exec(`alter table agencies disable trigger agency_guard; update agencies set verified = false where id = '${agency}'; alter table agencies enable trigger agency_guard`);
  const pause = (uid, kind, target, on) => as(uid, `select moderation_pause('${kind}', '${target}', ${on})`);
  const visible = async () => (await as(guide, `select 1 from tours where id = '${id}'`)).length === 1;
  await assert.rejects(pause(owner, "tour", id, true), /not admin/);
  for (const [kind, target] of [["tour", id], ["agency", agency]]) {
    await pause(admin, kind, target, true);
    assert.equal(await visible(), false, kind);
    await assert.rejects(book(tourist, "PAUSE02", id, 21), /tour not available/);
    assert.equal((await say(tourist, trip, "мы едем?")).length, 1);
    await assert.rejects(confirm(waiting), /tour_paused/);
    if (kind === "agency") await as(owner, `update agencies set paused_at = null, phone = '+996700000001' where id = '${agency}'`).catch(() => {});
    assert.equal(await visible(), false, `${kind}: само агентство паузу не снимает`);
    await pause(admin, kind, target, false);
    assert.equal(await visible(), true, kind);
  }
  assert.equal((await q(`select verified from agencies where id = '${agency}'`))[0].verified, false); // пауза не выдаёт «проверено»
  await pause(admin, "tour", id, true);
  await setTour(owner, id, "paused_at = null, status = 'hidden'");
  await setTour(owner, id, "status = 'review'");
  assert.equal(await visible(), false); // скрыть и вернуть — паузу не обойти
});

test("жалоба на тур: убрать — вернётся агентству с причиной, нет нарушения — пауза снята", async () => {
  const { id } = await tourIn(owner);
  await setTour(admin, id, "status = 'published'");
  const report = (uid) => as(uid, `select report_tour('${id}', 'fraud')`);
  await assert.rejects(report(owner), /not_found/);
  const open = async () => (await as(admin, `select id from reports where kind = 'tour' and target_id = '${id}' and resolved_at is null`)).map((r) => r.id);
  const state = async () => (await q(`select status, published, paused_at is not null paused from tours where id = '${id}'`))[0];
  await report(tourist);
  await report(tourist);
  const [r, ...more] = await open();
  assert.equal(more.length, 0);
  await as(admin, `select moderation_pause('tour', '${id}', true)`);
  await as(admin, `select resolve_report('${r}', false)`);
  assert.deepEqual(await state(), { status: "published", published: true, paused: false });
  await report(tourist);
  await as(admin, `select resolve_report('${(await open())[0]}', true)`);
  assert.deepEqual(await state(), { status: "rejected", published: false, paused: false });
});

test("журнал: кто и что сменил, видит только админ", async () => {
  await db.exec("delete from audit_log");
  const { id } = await tourIn(owner);
  await setTour(admin, id, "status = 'rejected', reject_reason = 'мало фото'");
  await as(admin, `select moderation_pause('tour', '${id}', true)`);
  assert.deepEqual(await as(admin, "select actor, actor_role, entity, old_status, new_status, reason from audit_log order by id"), [
    { actor: admin, actor_role: "admin", entity: "tours", old_status: "review", new_status: "rejected", reason: "мало фото" },
    { actor: admin, actor_role: "admin", entity: "tours", old_status: "rejected", new_status: "paused", reason: null },
  ]);
  assert.equal((await as(owner, "select 1 from audit_log")).length, 0);
  await assert.rejects(as(admin, "delete from audit_log"), /permission denied/);
});

test("сквозной путь: заявка → подтверждение → билет → чат → жалоба, воронка всё посчитала", async () => {
  const { id: tour } = await tourIn(owner);
  await setTour(admin, tour, "status = 'published'");
  const funnel = async () => (await as(admin, "select funnel(1) f"))[0].f;
  const was = await funnel();
  for (const e of ["tour_view", "tour_view", "booking_start"]) await as(tourist, `select track_event('${e}', '${tour}', 'web')`);
  await as(tourist, "select track_event('tour_view', 'нет такого', 'web')"); // чужой мусор не копится
  const id = await book(tourist, "PATH001", tour, 25);
  await confirm(id);
  const trip = (await as(tourist, `select my_trip('${id}') t`))[0].t;
  assert.deepEqual([trip.status, trip.guide.name, trip.agency.name], ["confirmed", "Гид", "Агентство"]);
  const m = (await say(owner, id, "ждём вас"))[0].id;
  assert.equal((await as(guide, `select 1 from booking_messages where booking_id = '${id}'`)).length, 0); // чужой гид чата не видит
  await as(tourist, `select report_content('message', '${m}', 'other')`);
  await as(tourist, "select cancel_booking('PATH001')");
  const now = await funnel();
  assert.deepEqual(["view", "start", "created", "confirmed", "cancelled"].map((k) => now[k] - was[k]), [2, 1, 1, 1, 1]);
  await assert.rejects(as(owner, "select funnel(1)"), /not admin/);
  await assert.rejects(as(tourist, "select * from funnel_daily"), /permission denied/);
});

test("счётчик без гида: по городам, без мусора, видит только админ", async () => {
  const report = async () => Object.fromEntries((await as(admin, "select usage_report(30) r"))[0].r.map((x) => [x.event + ":" + x.city, x.n]));
  assert.deepEqual(await report(), {});
  await db.exec("set role anon");
  try {
    for (const [event, city] of [["walk_open", "osh"], ["walk_open", "osh"], ["share", "talas"], ["walk_open", "нет такого"]]) await db.query("select track_usage($1, $2, 'app')", [event, city]);
    await assert.rejects(db.query("select track_usage('что угодно', 'osh', 'app')"), /usage_daily_event_check/);
    await assert.rejects(db.query("select usage_report(30)"), /permission denied/);
    await assert.rejects(db.query("select * from usage_daily"), /permission denied/);
  } finally {
    await db.exec("reset role");
  }
  assert.deepEqual(await report(), { "walk_open:osh": 2, "share:talas": 1 });
  await assert.rejects(as(tourist, "select usage_report(30)"), /not admin/);
});

test("функции триггеров снаружи не вызвать", async () => {
  const { rows } = await db.query(`select distinct p.proname from pg_proc p join pg_trigger t on t.tgfoid = p.oid
    where p.pronamespace = 'public'::regnamespace and p.prosecdef and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))`);
  assert.deepEqual(rows, []);
});

test("прогулки: читают все, пишет админ, сломанную карточку база не примет", async () => {
  const quote = (x) => `'${JSON.stringify(x).replaceAll("'", "''")}'`;
  const add = (uid, id, data) => as(uid, `insert into walks (id, data) values ('${id}', ${quote(data)}) returning id`);
  // каждая вшитая проходит проверку базы: иначе её нельзя было бы ни поправить, ни скрыть
  for (const w of SELF_TOURS) await add(admin, w.id, toWalk(fromWalk(w), w));
  assert.equal((await as(tourist, "select 1 from walks")).length, SELF_TOURS.length);
  const good = toWalk(fromWalk(SELF_TOURS[0]), SELF_TOURS[0]);
  await assert.rejects(add(tourist, "self-mine", good), /row-level security/);
  await assert.rejects(add(admin, "mine", good), /walks_id_check/);
  for (const bad of [{ title: "" }, { lat: "40" }, { image: "https://example.com/a.jpg" }, { highlights: null }, { regions: [] }, { en: null }, { category: "x" }])
    await assert.rejects(add(admin, "self-bad", { ...good, ...bad }), /walks_data_check/, JSON.stringify(bad));
  assert.equal((await as(tourist, `update walks set hidden = true where id = '${SELF_TOURS[0].id}' returning id`)).length, 0);
  assert.equal((await as(tourist, "delete from walks returning id")).length, 0);
  assert.equal((await as(admin, "delete from walks returning id")).length, SELF_TOURS.length);
});
