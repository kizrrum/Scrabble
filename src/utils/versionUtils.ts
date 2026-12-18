/**
 * Версия приложения, способ установки и проверка обновлений.
 *
 * Модуль сознательно не тянет Node-API: он импортируется и клиентом (Vite),
 * и сервером (`server.ts`), поэтому вся логика здесь — чистые функции.
 */

export type InstallMethod = 'git-pm2' | 'git' | 'pm2' | 'docker' | 'standalone';

export interface VersionParts {
  major: number;
  minor: number;
  patch: number;
  prerelease: string;
}

/** Ответ сервера на GET /api/version. */
export interface ServerVersionInfo {
  name: string;
  /** Версия, реально работающая на сервере (из package.json). */
  version: string;
  /** Время сборки развёрнутого `dist/` (ISO) или null, если определить не удалось. */
  serverBuildTime: string | null;
  /** Как приложение установлено на этой машине. */
  installMethod: InstallMethod;
  /** Готовая команда обновления под текущий способ установки. */
  updateCommand: string;
  /** Каталог проекта на сервере (для команды обновления). */
  projectDir: string;
  repoUrl: string;
  commit: string | null;
  branch: string | null;
  /** Необязательный флаг: работаем в контейнере. */
  docker?: boolean;
}

/** Факторы окружения, по которым определяется способ установки. */
export interface InstallFactors {
  hasGit: boolean;
  isPm2Runtime: boolean;
  hasPm2Config: boolean;
  isDocker: boolean;
}

/**
 * Разбирает версию вида `1.2.3` или `1.2.3-beta.1`.
 * Возвращает null, если строка не похожа на версию.
 */
export function parseVersion(raw: string | null | undefined): VersionParts | null {
  if (typeof raw !== 'string') return null;
  const match = raw.trim().match(/^(\d+)\.(\d+)\.(\d+)(?:[-+]([0-9A-Za-z.-]+))?$/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? '',
  };
}

/**
 * Сравнивает две версии: < 0 (a старее b), 0 (равны), > 0 (a новее b).
 * Неизвестные версии считаются самыми старыми и равными между собой.
 */
export function compareVersions(a: string, b: string): number {
  const va = parseVersion(a);
  const vb = parseVersion(b);
  if (!va || !vb) return (va ? 1 : 0) - (vb ? 1 : 0);

  for (const key of ['major', 'minor', 'patch'] as const) {
    if (va[key] !== vb[key]) return va[key] > vb[key] ? 1 : -1;
  }
  // Релиз новее пре-релиза (1.0.0 > 1.0.0-beta), пустой суффикс = релиз.
  if (va.prerelease === vb.prerelease) return 0;
  if (!va.prerelease) return 1;
  if (!vb.prerelease) return -1;
  return va.prerelease > vb.prerelease ? 1 : -1;
}

export interface UpdateCheckInput {
  /** Версия, зашитая в бандл клиента на момент сборки. */
  clientVersion: string;
  /** Время сборки бандла клиента (ISO). */
  clientBuildTime: string | null;
  /** Версия, которую прямо сейчас отдаёт сервер (null — сервер недоступен/старый). */
  serverVersion: string | null;
  /** Время сборки развёрнутого на сервере `dist/` (ISO). */
  serverBuildTime: string | null;
}

/**
 * Есть ли смысл предложить обновление страницы.
 *
 * Срабатывает, когда сервер новее открытого в браузере бандла: по номеру версии
 * либо — при равных номерах — по времени сборки (например, хотфикс без бампа версии).
 * Если версию сервера получить не удалось, ничего не предлагаем (не пугаем зря).
 */
export function isUpdateAvailable(input: UpdateCheckInput): boolean {
  const { clientVersion, clientBuildTime, serverVersion, serverBuildTime } = input;
  if (!serverVersion) return false;
  if (!parseVersion(clientVersion)) return false;

  const cmp = compareVersions(serverVersion, clientVersion);
  if (cmp !== 0) return cmp > 0;

  if (clientBuildTime && serverBuildTime) {
    return clientBuildTime !== serverBuildTime;
  }
  return false;
}

/** Определяет способ установки по признакам окружения. Приоритет — от специфичного к общему. */
export function detectInstallMethod(f: InstallFactors): InstallMethod {
  if (f.isDocker) return 'docker';
  if (f.hasGit && (f.isPm2Runtime || f.hasPm2Config)) return 'git-pm2';
  if (f.hasGit) return 'git';
  if (f.isPm2Runtime || f.hasPm2Config) return 'pm2';
  return 'standalone';
}

export interface UpdateCommandOptions {
  /** Абсолютный путь к каталогу проекта на сервере. */
  projectDir: string;
  /** Имя процесса pm2 (по умолчанию `scrabble`). */
  pm2Name?: string;
  /** Ветка для `git pull` (по умолчанию `main`). */
  branch?: string;
}

/**
 * Собирает точную команду обновления под конкретный способ установки —
 * чтобы в «О программе» показать то, что реально сработает на этой машине.
 */
export function buildUpdateCommand(method: InstallMethod, opts: UpdateCommandOptions): string {
  const dir = opts.projectDir || '.';
  const pm2Name = opts.pm2Name || 'scrabble';
  const branch = opts.branch || 'main';

  switch (method) {
    case 'docker':
      return 'docker compose pull && docker compose up -d';
    case 'git-pm2':
      return `cd ${dir} && git pull origin ${branch} && npm ci && npm run build && pm2 restart ${pm2Name}`;
    case 'git':
      return `cd ${dir} && git pull origin ${branch} && npm ci && npm run build && npm start`;
    case 'pm2':
      return `cd ${dir} && npm ci && npm run build && pm2 restart ${pm2Name}`;
    case 'standalone':
    default:
      return `cd ${dir} && npm ci && npm run build && npm start`;
  }
}

/** Человекочитаемое название способа установки (RU). */
export function describeInstallMethod(method: InstallMethod): string {
  switch (method) {
    case 'docker':
      return 'Docker-контейнер';
    case 'git-pm2':
      return 'git + pm2 (документированный способ)';
    case 'git':
      return 'git (ручной запуск)';
    case 'pm2':
      return 'pm2 (без git)';
    case 'standalone':
    default:
      return 'ручной запуск (node dist/server.cjs)';
  }
}
