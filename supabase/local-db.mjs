// База проекта в Postgres прямо в node (PGlite), без сети: схема + все миграции.
// Для тестов (db.test.mjs) и для приложения на своём компьютере (scripts/local-stage.mjs).
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const dir = new URL("./", import.meta.url);
const sql = (f) => fs.readFileSync(new URL(f, dir), "utf8").replace(/create extension[^;]*;/g, "");

// то, что на Supabase уже есть: роли, вход, хранилище, расписание, запросы в сеть. Кто спрашивает — в t.uid / t.role
const SUPABASE = `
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
    alter default privileges in schema public grant all on functions to anon, authenticated;`;

export async function makeDb() {
  const db = new PGlite();
  await db.exec(SUPABASE);
  await db.exec(sql("schema.sql"));
  for (const f of fs.readdirSync(new URL("migrations/", dir)).sort()) await db.exec(sql(`migrations/${f}`));
  return db;
}
