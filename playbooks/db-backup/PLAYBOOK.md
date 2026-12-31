# Копия базы

Бесплатный Supabase копий не делает. `db-backup.yml` раз в сутки снимает копию, проверяет её, шифрует и хранит 14 дней.

## Включить (секреты вводит только владелец)
1. GitHub → New repository → `viamia-backup`, **Private**.
2. Положить `db-backup.yml` в `.github/workflows/`.
3. Settings → Secrets → Actions: `DB_URL` (Supabase → Connect → Session pooler) и `BACKUP_PASSPHRASE` (от 20 знаков; потеряли фразу — копии не открыть).
4. Actions → db-backup → Run workflow, дождаться зелёной галочки.
5. В политике (`src/privacy-text.js`, ru и en, дата) добавить: «Резервные копии — до 14 дней».

## Восстановить
1. Скачать файл из Actions, расшифровать: `gpg -d db.dump.gpg > db.dump`.
2. Сначала — в пустой проект: `pg_restore --clean --if-exists --no-owner -d "$NEW_DB_URL" db.dump`. В рабочую базу — только после проверки.

Не входит: сами файлы Storage (фото туров, документы агентств) — только их список.
