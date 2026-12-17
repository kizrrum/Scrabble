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
```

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

## 7. Аудит уязвимостей (необязательно)

```bash
npm audit
npm audit fix
npm run build && pm2 restart scrabble
```
