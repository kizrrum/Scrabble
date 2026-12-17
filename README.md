# Эрудит — Scrabble на русском

[![CI](https://github.com/kizrrum/Scrabble/actions/workflows/ci.yml/badge.svg)](https://github.com/kizrrum/Scrabble/actions/workflows/ci.yml)

Классическая настольная игра «Эрудит» (русский Scrabble) с умным ИИ-соперником,
проверкой слов, множителями клеток и режимом игры по сети (PvP) в браузере.

## Возможности

- 🎮 **Одиночная игра** против ИИ — движок поиска лучшего хода на GADDAG-словаре (~986 КБ русских слов).
- ✅ **Проверка слов** и поиск **анаграмм** по стойке.
- 🏆 **Бонусы клеток** (×2/×3 за слово и букву, центр) и полный подсчёт очков.
- 🌐 **Онлайн PvP по локальной сети** (Socket.io): комнаты, зрители, чат, реконнект игрока.
- 📊 **Статистика игрока** (localStorage) и **история партий** (CSV на сервере).
- 🧪 **Встроенные автотесты** — 14 проверок правил, словаря, сети и PvP.

## Требования

- **Node.js 20 или новее** (зафиксировано в `.nvmrc` и `package.json → engines`) и npm.
- Linux / macOS / Windows.
  - **Ubuntu, Debian, CentOS Stream / 8 / 9, Fedora, macOS, Windows** — Node 20+ ставится обычным способом (nvm, официальный установщик, `dnf module install nodejs:20`).
  - **CentOS 7** — системный Node слишком старый, поставьте Node 20 из NodeSource:
    ```bash
    curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
    sudo yum install -y nodejs
    ```

## Простейший запуск (режим разработки)

```bash
npm install
npm run dev
```

Откройте **http://localhost:3002**.

## Продакшн-запуск

Собрать фронтенд (Vite) и сервер (esbuild → `dist/`), затем запустить:

```bash
npm install
npm run build
npm start          # раздаёт собранный фронтенд из ./dist
```

Или одной командой (сборка + запуск):

```bash
npm run serve
```

## Развёртывание на сервере (pm2)

Репозиторий содержит готовый конфиг `ecosystem.config.cjs`:

```bash
git clone https://github.com/kizrrum/Scrabble.git scrabble
cd scrabble
npm ci
npm run build
pm2 start ecosystem.config.cjs
pm2 save
```

Обновление после `git pull`:

```bash
git pull
npm ci
npm run build
pm2 restart scrabble
```

## Переменные окружения

| Переменная | По умолчанию | Описание |
|---|---|---|
| `PORT` | `3002` | Порт, на котором слушает сервер |
| `NODE_ENV` | — | Раздача собранного `./dist` — **режим по умолчанию**. Vite dev-сервер включается только при `NODE_ENV=development` |

Production — это поведение по умолчанию, поэтому `npm start` (то есть `node dist/server.cjs`)
всегда раздаёт собранный фронтенд. Режим разработки — только через `npm run dev`.

Пример смены порта:

```bash
PORT=8080 npm start
```

## Игра по сети (PvP)

Играть можно с любого устройства в той же сети (второй ПК, ноутбук, телефон).
Клиент подключается к тому адресу, **с которого открыта страница**, поэтому важны
два правила: играть нужно по IP сервера (не `localhost`) и порт `3002` должен быть
открыт в firewall.

**Шаг 1. Запустите сервер на «главном» компьютере**

```bash
npm start        # или npm run dev для режима разработки
```

Сервер печатает адрес, например `Server & Socket.io running on http://localhost:3002`.

**Шаг 2. Откройте игру у себя**

Перейдите на `http://localhost:3002` → **PvP → Создать комнату**. Появится код (например, `PVP-X9Z8`),
QR-код и готовая ссылка-приглашение вида `http://192.168.1.50:3002/?room=PVP-X9Z8`.

**Шаг 3. Позовите второго игрока**

Второй игрок открывает в браузере **адрес сервера** — `http://<IP-сервера>:3002`
(например `http://192.168.1.50:3002`, **не** `localhost`), затем одним из способов:

- «Копировать» ссылку-приглашение и открыть её, **или**
- отсканировать QR-код, **или**
- **PvP → Войти по коду** и ввести код комнаты, **или**
- выбрать комнату в списке **«Активные комнаты»** (обновляется автоматически) и нажать «Играть».

**Шаг 4. Дополнительно**

- **Смотреть**: кнопка «Смотреть» в активной комнате — режим зрителя.
- **Чат**: встроенный чат комнаты.
- **Свой адрес сервера**: поле «Адрес сервера (Socket.io)» в окне PvP; по умолчанию
  подставляется адрес из эндпоинта `/api/network-ip`.

**Если не подключается**

- Второй игрок использует `localhost` вместо IP сервера → `localhost` указывает на его собственный ПК. Нужен IP сервера.
- Закрыт порт `3002` в firewall сервера. Откройте его, например:
  `sudo ufw allow 3002/tcp` (Ubuntu) или `sudo firewall-cmd --add-port=3002/tcp --permanent && sudo firewall-cmd --reload` (CentOS/RHEL).
- Устройства в разных сетях/VPN — PvP рассчитан на одну локальную сеть.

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
