# Публикация MGPU-Voxels Lab

Сайт доступен по адресу [mgpu-voxels.sacura-test.duckdns.org](https://mgpu-voxels.sacura-test.duckdns.org/).
Старые ссылки вида [sacura-test.duckdns.org/mgpu-voxels/#roadmap/step-2](https://sacura-test.duckdns.org/mgpu-voxels/#roadmap/step-2)
перенаправляют на [тот же урок](https://mgpu-voxels.sacura-test.duckdns.org/#roadmap/step-2).
Браузер хранит гостевые заметки и настройки отдельно для каждого домена.

Каждый push в `main` запускает [Deploy MGPU-Voxels Lab](../.github/workflows/deploy.yml).
Повторную публикацию можно запустить на вкладке **Actions** через **Run workflow** для `main`.
Workflow устанавливает зависимости из lock-файла, запускает тесты и сборку на Node.js 24.
Только актуальный коммит отправляет на сервер содержимое `dist/`. Файл `Start.html` остаётся в сборочном окружении.
После переключения версии workflow проверяет перенаправление со старого адреса и сравнивает HTML, JS и CSS по HTTPS с результатом сборки.

<a id="google"></a>
## Вход через Google

Веб-версия использует [проект Firebase mgpu-voxels-lab-519400](https://console.firebase.google.com/project/mgpu-voxels-lab-519400/overview) и [публичные настройки приложения](../src/firebase-web.json). Они входят в обычную сборку и не содержат секретов OAuth или ключей сервисного аккаунта. Хостинг остаётся на Sacura. Для входа посетителю нужен только свой аккаунт Google.

В **Authentication → Sign-in method** включён [Google](https://firebase.google.com/docs/auth/web/google-signin). В **Settings → Authorized domains** разрешены `mgpu-voxels.sacura-test.duckdns.org`, `127.0.0.1` и `localhost`. При смене домена добавь его в этот список.

Заметки и ответы хранятся в **Realtime Database** в регионе `europe-west1`. [Правила доступа](../database.rules.json) разрешают читать и менять ветку `study/{uid}` только её владельцу после входа через Google. Публикация сайта не меняет правила базы. После проверки новых правил на эмуляторах их можно опубликовать из корня проекта.

```sh
npx -y firebase-tools@latest deploy --only database --project mgpu-voxels-lab-519400
```

Для гостевой веб-версии задай `VITE_FIREBASE_CONFIG=off`. Для другого проекта можно заменить значение на JSON из [.env.example](../.env.example) с публичными параметрами своего приложения и адресом базы. Для локального запуска используй `.env.local`, для публикации — переменную окружения GitHub `mgpu-voxels`. Пустое значение использует основной проект. Файл `Start.html` всегда работает локально.

Для проверки без проекта Google запусти [локальные эмуляторы](https://firebase.google.com/docs/emulator-suite/install_and_configure) с установленной Java из корня репозитория.

```sh
npx -y firebase-tools@latest emulators:start --only auth,database --project demo-mgpu
```

В другом терминале запусти `npm run test:account`. Сообщения `permission_denied` ожидаемы при проверке запрета доступа к чужим данным. Для проверки через браузер задай `VITE_FIREBASE_EMULATORS=true` в `.env.local` и выполни `npm run dev`. При входе эмулятор предложит тестовый аккаунт. В production этот переключатель отключён.

## Доступ

Ключ SSH хранится в секрете `MGPU_DEPLOY_KEY` окружения GitHub `mgpu-voxels`, разрешённого только для ветки `main`.
Открытый ключ сервера закреплён в workflow. Если он сменится, сверь новый ключ через консоль сервера перед обновлением.
Пользователь `mgpu-deploy` может записывать файлы в `/srv/mgpu-voxels/www`. Его ключ в
`/var/lib/mgpu-deploy/.ssh/authorized_keys` ограничен следующей командой.

```text
restrict,command="/usr/bin/timeout 120 /usr/local/bin/mgpu-publish" ssh-ed25519 <открытый ключ>
```

[Скрипт публикации](publish.py) работает с Python 3.12+ и установлен как `/usr/local/bin/mgpu-publish`.
При изменении скрипта администратор обновляет его отдельно через
`install -o root -g root -m 755 deploy/publish.py /usr/local/bin/mgpu-publish` с Linux-окончаниями строк.
Деплой сайта не меняет этот скрипт.

## Версии и откат

Скрипт проверяет SHA-256 архива tar и лимит 32 МиБ, распаковывает сайт в отдельный каталог
и атомарно переключает символьную ссылку `current`. Хранятся три последние версии.
При ошибке загрузки активная версия сохраняется. Если ошибка обнаружена после переключения,
проверка HTTPS пометит запуск как неуспешный. Для постоянного отката отмени проблемный коммит в `main`.
Для срочного отката можно переключить ссылку на сервере между запусками деплоя.

```sh
cd /srv/mgpu-voxels/www
readlink current
ls -dt release-*/
# Укажи каталог нужной версии без завершающего слеша.
release='release-...'
test -f "$release/index.html" && ln -s "$release" rollback && mv -Tf rollback current
```

## Веб-сервер

Контейнер `mgpu-voxels` отдаёт статику внутри сети Docker. Для восстановления контейнера на Sacura используй команду ниже.

```sh
docker run --detach --name mgpu-voxels --restart unless-stopped \
  --network sacura-staging_edge --read-only --user 65534:65534 \
  --cap-drop ALL --security-opt no-new-privileges \
  --tmpfs /data:rw,noexec,nosuid,nodev,size=4m,uid=65534,gid=65534 \
  --mount type=bind,src=/srv/mgpu-voxels/www,dst=/site,readonly \
  caddy:2-alpine caddy file-server --root /site/current --listen :8080 --no-compress
```

Внешний Caddy обслуживает несколько приложений. Для лаборатории нужен отдельный блок уровня сайта.

```caddyfile
mgpu-voxels.sacura-test.duckdns.org {
    encode zstd gzip
    reverse_proxy mgpu-voxels:8080
}
```

В блоке `sacura-test.duckdns.org` перед общим `handle` сохрани перенаправление только для лаборатории.
Caddy убирает префикс пути и сохраняет параметры запроса. Браузер переносит часть после `#` на новый адрес.

```caddyfile
    @mgpu path /mgpu-voxels /mgpu-voxels/*
    handle @mgpu {
        route {
            uri strip_prefix /mgpu-voxels
            redir * https://mgpu-voxels.sacura-test.duckdns.org{uri} 302
        }
    }
```
