# Автозагрузка сборки в Google Play (один раз, ~10 мин)

После этого Actions → mobile-android сам кладёт подписанный .aab в закрытое тестирование (дорожка alpha).
Шаг в `.github/workflows/mobile-android.yml` — «загрузка в Google Play». Без секрета он просто пропускается.

## 1. Служебный аккаунт и ключ (Google Cloud)
1. console.cloud.google.com → вверху выбрать проект Firebase приложения (тот же, где push).
2. Меню → APIs & Services → Library → «Google Play Android Developer API» → Enable.
3. Меню → IAM & Admin → Service Accounts → Create service account.
   Имя: `play-upload`. Роли в проекте не нужны → Done.
4. Открыть созданный аккаунт → вкладка Keys → Add key → Create new key → JSON → Create.
   Скачается файл .json. Это ключ: никому не пересылать и не класть в репозиторий.
5. Скопировать адрес аккаунта: вида `play-upload@<проект>.iam.gserviceaccount.com`.

## 2. Доступ в Play Console
1. play.google.com/console → «Пользователи и разрешения» → «Пригласить новых пользователей».
2. Адрес — из п. 1.5.
3. Вкладка «Разрешения для приложений» → добавить «ViaMia — гид по Ошу» → включить
   «Выпускать приложения на тестовые треки» (и «Просматривать информацию о приложении»).
4. «Пригласить пользователя» → подтвердить.

## 3. Секрет в GitHub
1. github.com/sttqor/ViaMia → Settings → Secrets and variables → Actions → New repository secret.
2. Name: `PLAY_SERVICE_ACCOUNT`. Secret: всё содержимое .json из п. 1.4 (открыть блокнотом, скопировать целиком).
3. Add secret. Файл .json после этого можно удалить с компьютера.

## 4. Проверка
Actions → mobile-android → Run workflow (ветка с нужным кодом). В конце шаг «загрузка в Google Play»
должен быть зелёным, а в Play Console → Закрытое тестирование появится новый выпуск.
Ошибка «The caller does not have permission» — доступ из п. 2 ещё не применился (бывает до суток) или не те права.
