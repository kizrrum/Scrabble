# Эрудит — Scrabble на русском

[![CI](https://github.com/kizrrum/Scrabble/actions/workflows/ci.yml/badge.svg)](https://github.com/kizrrum/Scrabble/actions/workflows/ci.yml)

Классическая настольная игра «Эрудит» (русский Scrabble) с умным ИИ-соперником,
проверкой слов, множителями клеток и режимом игры по сети (PvP) в браузере.

## ⚡ Быстрый старт (проще некуда)

Нужен только **Node.js 20.19+** (или 22.12+). Скопируйте целиком и выполните:

```bash
git clone https://github.com/kizrrum/Scrabble.git
cd Scrabble
npm install
npm run serve
```

Откройте **http://localhost:3002** — и играйте. Вот и всё.

> `npm run serve` = сборка + запуск. Если нужно раздельно: `npm run build`, затем `npm start`.

| Задача | Команда |
|---|---|
| Обычный запуск (после первого раза) | `npm start` |
| Режим разработки (авто-перезагрузка) | `npm run dev` |
| Сборка фронтенда и сервера | `npm run build` |
| Проверка типов | `npm run lint` |

## 🌐 Играть по сети за 2 минуты

1. На «главном» компьютере запустите сервер: `npm run serve` (или `npm start`).
2. Откройте у себя `http://localhost:3002` → **PvP → Создать комнату**. Появятся код,
   QR-код и ссылка-приглашение.
3. Второй игрок открывает в браузере **адрес сервера** — `http://<IP-сервера>:3002`
   (например `http://192.168.1.50:3002`, **не** `localhost`) — и входит любым способом:
   - открыть ссылку-приглашение («Копировать»), **или**
   - отсканировать QR-код, **или**
   - **PvP → Войти по коду** и ввести код комнаты, **или**
   - выбрать комнату в списке **«Активные комнаты»** и нажать «Играть».
4. Дополнительно: кнопка «Смотреть» (режим зрителя) и чат комнаты.

**Если не подключается:** второй игрок должен открывать **IP сервера**, а не `localhost`;
порт `3002` должен быть открыт в firewall
(`sudo ufw allow 3002/tcp` или `sudo firewall-cmd --add-port=3002/tcp --permanent && sudo firewall-cmd --reload`).
Играйте в одной локальной сети.

## Возможности

- 🎮 **Одиночная игра** против ИИ — движок поиска лучшего хода на GADDAG-словаре (~986 КБ русских слов).
- ✅ **Проверка слов** и поиск **анаграмм** по стойке.
- 🏆 **Бонусы клеток** (×2/×3 за слово и букву, центр) и полный подсчёт очков.
- 🌐 **Онлайн PvP по локальной сети** (Socket.io): комнаты, зрители, чат, реконнект игрока.
- 📊 **Статистика игрока** (localStorage) и **история партий** (CSV на сервере).
- 🧪 **Встроенные автотесты** — 17 проверок правил, словаря, сети и PvP.
- 💡 **Подсказка фиксируется**: факт использования подсказки попадает в историю ходов
  и в статистику, а в PvP-игре об этом сообщается сопернику и зрителям в чате комнаты.
- 📡 **PvP-комнаты видны из одиночного режима**: кнопка «PvP» мигает и показывает
  счётчик, когда кто-то создал комнату или она стала полной — можно подключиться
  или посмотреть партию как зритель.
- 💬 **Непрочитанные сообщения чата**: если в PvP-партии закрыть окно комнаты и
  придёт сообщение от соперника, кнопка «PvP» замигает с голубым счётчиком (как в
  мессенджерах) и всплывёт подсказка «Новое сообщение от "Имя"».

## Требования

- **Node.js 20.19+ или 22.12+** (зафиксировано в `.nvmrc` и `package.json → engines`) и npm.
- Linux / macOS / Windows. Сначала определите систему:
  ```bash
  cat /etc/os-release
  ```
  - **Debian / Ubuntu:**
    ```bash
    curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
    sudo apt-get install -y nodejs
    ```
  - **RHEL / CentOS / Fedora:**
    ```bash
    curl -fsSL https://rpm.nodesource.com/setup_22.x | sudo bash -
    sudo yum install -y nodejs
    ```
  - **Без root (nvm):**
    ```bash
    curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
    source ~/.nvm/nvm.sh && nvm install 22 && nvm alias default 22
    ```
  - **macOS / Windows** — официальный установщик или nvm.
  - Если версия ниже требуемой, при установке будет предупреждение `EBADENGINE` —
    это **не ошибка**, сборка проходит. Подробнее — в [DEPLOY.md](DEPLOY.md).

## Развёртывание на сервере (pm2)

> 📋 Пошаговая шпаргалка по развёртыванию и обновлению — в [DEPLOY.md](DEPLOY.md).

Репозиторий содержит готовый конфиг `ecosystem.config.cjs`. На сервере:

```bash
git clone https://github.com/kizrrum/Scrabble.git scrabble
cd scrabble
npm ci
npm run build
pm2 delete scrabble 2>/dev/null || true
pm2 start ecosystem.config.cjs
sleep 4 && curl -fsS http://localhost:3002/api/health
pm2 save
```

Обновление после изменений в репозитории:

```bash
git pull origin main
npm ci
npm run build
pm2 restart scrabble
sleep 4 && curl -fsS http://localhost:3002/api/health
```

> `git pull origin main` работает всегда. Если ветка уже настроена на `origin/main`,
> достаточно `git pull`. Настроить один раз:
> ```bash
> git branch --set-upstream-to=origin/main main
> ```

> Если репозиторий лежит не под вашим пользователем (например, от `root`), git может
> пожаловаться на «dubious ownership». Один раз выполните:
> ```bash
> git config --global --add safe.directory /path/to/scrabble
> ```

## Переменные окружения

| Переменная | По умолчанию | Описание |
|---|---|---|
| `PORT` | `3002` | Порт, на котором слушает сервер |
| `NODE_ENV` | — | Раздача собранного `./dist` — **режим по умолчанию**. Vite dev-сервер включается только при `NODE_ENV=development` |

Production — это поведение по умолчанию, поэтому `npm start` (то есть `node dist/server.cjs`)
всегда раздаёт собранный фронтенд. Режим разработки — только через `npm run dev`.

Порт задаётся либо переменной окружения, либо в `ecosystem.config.cjs` (раздел `env`).
Файл `.env` сервер **не читает**:

```bash
PORT=8080 npm start
```

## Устранение неполадок

| Симптом | Причина / решение |
|---|---|
| У второй машины не открывается | Играйте по **IP сервера** (`http://192.168.1.50:3002`), а не `localhost` — `localhost` указывает на сам клиент. |
| Порт закрыт | Откройте `3002` в firewall: `sudo ufw allow 3002/tcp` или `sudo firewall-cmd --add-port=3002/tcp --permanent && sudo firewall-cmd --reload`. |
| `curl` к серверу сразу после старта не отвечает | Дайте 3–5 секунд после запуска, затем `curl http://localhost:3002/api/health`. |
| `pm2 status` показывает `online`, но сайт недоступен | Смотрите лог: `pm2 logs scrabble --lines 50`. Строка `[erudit] ... PORT=3002 dist=true` покажет конфигурацию. |
| `EADDRINUSE` (порт занят) | Освободите порт: `pm2 delete scrabble; fuser -k 3002/tcp`, затем запустите снова. |
| `EBADENGINE` при `npm ci` | Это **предупреждение**, а не ошибка — сборка проходит. Чтобы убрать, обновите Node до 22.12+ (20.19+): [DEPLOY.md → Node.js](DEPLOY.md#3-nodejs-требования-и-обновление). |
| `git pull` ругается на «dubious ownership» | `git config --global --add safe.directory /path/to/scrabble`. |
| `There is no tracking information for the current branch` | `git pull origin main` (работает всегда) или один раз `git branch --set-upstream-to=origin/main main`. |
| Устройства в разных сетях или через VPN | PvP рассчитан на **одну локальную сеть**. |

## Полезные скрипты

| Команда | Действие |
|---|---|
| `npm run dev` | Сервер разработки (Vite + HMR + Socket.io), порт 3002 |
| `npm run build` | Сборка фронтенда (Vite) и сервера (esbuild → `dist/server.cjs`) |
| `npm start` | Запуск собранного сервера из `dist/` (production, режим по умолчанию) |
| `npm run serve` | `build` + `start` одной командой |
| `npm run clean` | Удалить `dist/` и корневые `server.cjs*.map` (кроссплатформенно) |
| `npm run lint` | Проверка типов (`tsc --noEmit`) |

## Структура проекта

```
src/                 # React-приложение (Vite + TypeScript)
  components/        # UI-компоненты (доска, стойка, модальные окна и т.д.)
  constants/         # буквы и множители доски
  dictionary/        # GADDAG-словарь и список русских слов
  utils/             # игровая логика, статистика, автотесты
server.ts            # Express + Socket.io + определение сетевого IP
ecosystem.config.cjs # Конфиг pm2 для production-развёртывания
DEPLOY.md            # Шпаргалка по развёртыванию и обновлению
.github/workflows/   # CI: сборка и smoke-тест на Linux (Node 20 / 22)
.nvmrc               # Рекомендуемая версия Node
index.html           # точка входа для Vite
```

## Непрерывная интеграция

GitHub Actions (`.github/workflows/ci.yml`) на каждый push/PR запускает на **ubuntu-latest**
для Node 20 и 22: `npm ci` → `npm run lint` → `npm run build` → запуск `node dist/server.cjs`
и проверку `GET /api/health`. Это подтверждает, что проект собирается и стартует с нуля на Linux.

## Лицензия

GPL-3.0
