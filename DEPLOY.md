# Развёртывание и обновление — шпаргалка

Пути даны для примера — подставьте свои.
Каталог проекта: `/usr/share/ampache/www/public/scrabble` · Порт: `3002`.

## 0. Первый запуск (один раз)

```bash
git clone https://github.com/kizrrum/Scrabble.git scrabble
cd scrabble
npm ci
npm run build
pm2 delete scrabble 2>/dev/null || true
pm2 start ecosystem.config.cjs
pm2 save
sleep 4 && curl -fsS http://localhost:3002/api/health
```

## 1. Обновление после изменений в GitHub (обычный случай)

```bash
cd /usr/share/ampache/www/public/scrabble
git pull origin main
npm ci
npm run build
pm2 restart scrabble
sleep 4 && curl -fsS http://localhost:3002/api/health
```

Одной строкой:

```bash
cd /usr/share/ampache/www/public/scrabble && git pull origin main && npm ci && npm run build && pm2 restart scrabble && sleep 4 && curl -fsS http://localhost:3002/api/health
```

## 2. Проверка, что всё живо

```bash
pm2 status
pm2 logs scrabble --lines 50 --nostream
ss -tlnp | grep 3002
curl -fsS http://localhost:3002/api/health      # ожидаем {"status":"ok",...}
curl -fsS http://localhost:3002/api/version     # версия, сборка и способ установки
```

> После `git pull && npm run build` игрокам не нужно обновлять вкладку вручную: клиент
> сравнивает свою версию с серверной (`/api/version`) и сам предлагает обновиться.


## 3. Node.js: требования и обновление

Нужен Node **20.19+ или 22.12+**. Проверить: `node -v`.
Если версия ниже (например `22.11.0`), при `npm ci` появится `EBADENGINE`.
Это **предупреждение, а не ошибка**: `npm ci`, `npm run build` и `pm2 restart`
проходят, игра работает. Можно ничего не делать. Если хотите убрать
предупреждение — сначала определите систему:

```bash
cat /etc/os-release
```

**Debian / Ubuntu:**

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v
```

**RHEL / CentOS / Fedora:**

```bash
curl -fsSL https://rpm.nodesource.com/setup_22.x | sudo bash -
sudo yum install -y nodejs
node -v
```

> Скрипт `rpm.nodesource.com` рассчитан только на RPM-системы. На Debian/Ubuntu
> он завершится ошибкой «This script is intended for RPM-based systems».

**Любая система, есть nvm:**

```bash
nvm install 22 && nvm alias default 22 && nvm use 22
node -v
```

**nvm не установлен (без root тоже подойдёт):**

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.nvm/nvm.sh
nvm install 22 && nvm alias default 22
node -v
```

**NAS-прошивки (QNAP / Synology и подобные):** если нет `apt`/`yum`/`nvm` —
просто оставьте Node 22.11: предупреждение `EBADENGINE` безвредно, сборка проходит.

После смены версии Node пересоберите:

```bash
npm ci && npm run build && pm2 restart scrabble
```

## 4. Если `git pull` не работает

| Симптом | Решение |
|---|---|
| `detected dubious ownership in repository` | `git config --global --add safe.directory /usr/share/ampache/www/public/scrabble` |
| `There is no tracking information for the current branch` | `git pull origin main` (работает всегда) или один раз `git branch --set-upstream-to=origin/main main` |
| локальные правки мешают обновлению | `git stash && git pull origin main && git stash pop` |

## 5. Порт занят / сервер не отвечает

```bash
pm2 delete scrabble
fuser -k 3002/tcp 2>/dev/null || true
pm2 start ecosystem.config.cjs
sleep 4 && curl -fsS http://localhost:3002/api/health
```

> `curl` сразу после старта может не ответить — подождите 3–5 секунд: pm2
> показывает `online` раньше, чем приложение реально откроет порт.

## 6. Доступ с других устройств

Другая машина должна открывать **IP сервера**, а не `localhost`:
`http://192.168.1.102:3002`. Порт `3002` должен быть открыт в firewall
(`sudo ufw allow 3002/tcp` или `sudo firewall-cmd --add-port=3002/tcp --permanent && sudo firewall-cmd --reload`).

## 7. Выпуск новой версии

Версия хранится в `package.json` и попадает в бандл клиента и в `GET /api/version`.
Поднимайте её **осознанно, на релиз** — не на каждый push:

| Команда | Когда | Пример |
|---|---|---|
| `npm run release` | багфикс / мелкая доработка | `1.0.0 → 1.0.1` |
| `npm run release:minor` | новая возможность (совместимая) | `1.0.0 → 1.1.0` |
| `npm run release:major` | ломающие изменения | `1.0.0 → 2.0.0` |

Каждая команда поднимает версию в `package.json` и `package-lock.json`, создаёт коммит
`release: vX.Y.Z` с тегом `vX.Y.Z` и делает `git push --follow-tags`.

```bash
# обычный порядок: сначала код, потом версия
git add -A && git commit -m "fix: ..."
npm run release                 # patch: бамп + тег + push

# на сервере после релиза
cd /usr/share/ampache/www/public/scrabble && git pull origin main && npm ci && npm run build && pm2 restart scrabble
```

> ⚠️ `npm version` требует **чистого дерева**. Правки только в документации
> (`README.md`, `DEPLOY.md`, `.github/`) версию не бампают — хватит `git push`.

> 💡 Игрокам всё равно не нужно обновлять вкладку вручную: клиент сравнит время сборки
> с серверным (`/api/version`) и предложит обновиться. Номер версии — для истории релизов.

## 8. Аудит уязвимостей (необязательно)

```bash
npm audit
npm audit fix
npm run build && pm2 restart scrabble
```

### Почему текущие предупреждения `npm audit` можно не трогать

`npm audit` на этом проекте показывает ~11 уязвимостей, но в боевой конфигурации
(production-режим, локальная сеть) **ни одна из них не эксплуатируется**:

- **`vite` (critical, RCE через dev-сервер).** Vite-сервер поднимается только при
  `NODE_ENV=development` (см. `isDev` в `server.ts`). На сервере раздаётся
  собранный `./dist`, dev-сервер не стартует — уязвимость неприменима.
- **`proxy-addr` (critical, спуфинг IP).** Требует включённого `app.set('trust proxy', …)`,
  которого в проекте нет; `req.ip` не используется (читается только `req.headers.host`).
- **`ws`, `engine.io`, `socket.io-adapter`, `body-parser`, `nanoid`, `source-map-js`,
  `qs`, `semver`.** Это DoS-векторы (исчерпание памяти/сокетов), доступные только
  из локальной сети. Последствие — падение процесса, без утечки данных.

> ⚠️ **Не запускайте `npm audit fix --force`.** Он подтягивает мажорные версии
> (например, Express 5, Vite 7/8) и может сломать совместимость. Если хотите
> всё же почистить — делайте только `npm audit fix` (без `--force`), затем
> обязательно: `npm run lint` → `npm run build` → прогон автотестов в игре →
> проверка PvP. При сбое верните lockfile: `git checkout -- package-lock.json`.

