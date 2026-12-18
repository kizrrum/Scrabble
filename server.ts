import express from 'express';
import http from 'http';
import path from 'path';
import os from 'os';
import fs from 'fs';
import { execSync } from 'child_process';
import { Server, Socket } from 'socket.io';
import { formatHintChatNotice, formatHintBreakdown } from './src/utils/hintUtils';
import {
  isLikelyPhysicalInterface,
  isCarrierGradeNatIp,
  selectLanIp,
  pickLanFromList,
} from './src/utils/networkUtils';
import {
  detectInstallMethod,
  buildUpdateCommand,
  type InstallMethod,
} from './src/utils/versionUtils';

interface TileData {
  id: string;
  letter: string;
  points: number;
}

interface PlacedTile {
  row: number;
  col: number;
  tile: TileData;
}

interface Player {
  id: string; // socket.id
  token: string;
  role: 'p1' | 'p2';
  name: string;
  score: number;
  rack: TileData[];
  connected: boolean;
  hints: number; // сколько раз игрок использовал подсказку
}

interface ChatMessage {
  sender: string;
  text: string;
  timestamp: string;
}

interface Room {
  code: string;
  created: number;
  board: (TileData | null)[][];
  bag: TileData[];
  turn: 'p1' | 'p2';
  p1: Player | null;
  p2: Player | null;
  moveHistory: Array<{ player: string; word: string; points: number; time: string; breakdown?: string }>;
  chat: ChatMessage[];
  status: 'waiting' | 'active' | 'finished';
  winner?: string;
  passCount: number;
  hintTurn: 'p1' | 'p2' | null; // кто уже использовал подсказку в текущем ходу
  reconnectTimers: Record<string, NodeJS.Timeout>;
}

// Letter distribution must match the single-player client (src/constants/letters.ts)
// so that PvP and single-player games use the identical set. No wildcards.
const LETTER_DISTRIBUTION: Record<string, { count: number; points: number }> = {
  'А': { count: 10, points: 1 },
  'Б': { count: 3, points: 3 },
  'В': { count: 5, points: 2 },
  'Г': { count: 3, points: 3 },
  'Д': { count: 5, points: 2 },
  'Е': { count: 9, points: 1 },
  'Ё': { count: 1, points: 3 },
  'Ж': { count: 2, points: 5 },
  'З': { count: 2, points: 5 },
  'И': { count: 8, points: 1 },
  'Й': { count: 4, points: 2 },
  'К': { count: 6, points: 2 },
  'Л': { count: 4, points: 2 },
  'М': { count: 5, points: 2 },
  'Н': { count: 8, points: 1 },
  'О': { count: 10, points: 1 },
  'П': { count: 6, points: 2 },
  'Р': { count: 6, points: 2 },
  'С': { count: 6, points: 2 },
  'Т': { count: 5, points: 2 },
  'У': { count: 3, points: 3 },
  'Ф': { count: 1, points: 10 },
  'Х': { count: 2, points: 5 },
  'Ц': { count: 1, points: 10 },
  'Ч': { count: 2, points: 5 },
  'Ш': { count: 1, points: 10 },
  'Щ': { count: 1, points: 10 },
  'Ъ': { count: 1, points: 10 },
  'Ы': { count: 2, points: 5 },
  'Ь': { count: 2, points: 5 },
  'Э': { count: 1, points: 10 },
  'Ю': { count: 1, points: 10 },
  'Я': { count: 3, points: 3 },
};

function createEmptyBoard(): (TileData | null)[][] {
  const board: (TileData | null)[][] = [];
  for (let r = 0; r < 15; r++) {
    const row: (TileData | null)[] = [];
    for (let c = 0; c < 15; c++) {
      row.push(null);
    }
    board.push(row);
  }
  return board;
}

function generateLetterBag(): TileData[] {
  const bag: TileData[] = [];
  let idCounter = 1;
  for (const [letter, config] of Object.entries(LETTER_DISTRIBUTION)) {
    for (let i = 0; i < config.count; i++) {
      bag.push({
        id: `tile_${letter}_${idCounter++}`,
        letter,
        points: config.points
      });
    }
  }
  // Shuffle
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

const rooms: Map<string, Room> = new Map();

// How long to keep an abandoned room alive after a player disconnects
// before automatically deleting it, so the opponent can reconnect. 5 minutes.
const RECONNECT_TIMEOUT_MS = 5 * 60 * 1000;

// ---- Long-term game history (simple CSV file) -----------------------------
const DATA_DIR = path.join(process.cwd(), 'data');
const HISTORY_FILE = path.join(DATA_DIR, 'game_history.csv');
const HISTORY_HEADER = 'ts,mode,my_name,opp_name,my_score,opp_score,result';

function csvEscape(value: string | number): string {
  const s = String(value);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function ensureHistoryFile(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(HISTORY_FILE)) fs.writeFileSync(HISTORY_FILE, HISTORY_HEADER + '\n', 'utf8');
}

function appendGameResult(rec: {
  mode: string;
  myName: string;
  oppName: string;
  myScore: number;
  oppScore: number;
  result: string;
}): void {
  try {
    ensureHistoryFile();
    const row = [
      new Date().toISOString(),
      csvEscape(rec.mode),
      csvEscape(rec.myName),
      csvEscape(rec.oppName),
      rec.myScore,
      rec.oppScore,
      csvEscape(rec.result)
    ].join(',');
    fs.appendFileSync(HISTORY_FILE, row + '\n', 'utf8');
  } catch (err) {
    // Никогда не роняем сервер из-за проблем с файлом истории
    console.error('[erudit] Не удалось записать историю партий:', err);
  }
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(field); field = '';
    } else {
      field += ch;
    }
  }
  result.push(field);
  return result;
}

function readHistory(limit: number): Array<{ timestamp: string; mode: string; myName: string; oppName: string; myScore: number; oppScore: number; result: string }> {
  try {
    ensureHistoryFile();
    const content = fs.readFileSync(HISTORY_FILE, 'utf8');
    const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
    const rows: Array<{ timestamp: string; mode: string; myName: string; oppName: string; myScore: number; oppScore: number; result: string }> = [];
    for (const line of lines) {
      if (line === HISTORY_HEADER) continue;
      const parts = parseCsvLine(line);
      if (parts.length < 7) continue;
      rows.push({
        timestamp: parts[0],
        mode: parts[1],
        myName: parts[2],
        oppName: parts[3],
        myScore: parseInt(parts[4], 10) || 0,
        oppScore: parseInt(parts[5], 10) || 0,
        result: parts[6]
      });
    }
    rows.reverse(); // most recent first
    return rows.slice(0, limit);
  } catch (err) {
    // Отдаём пустой список вместо 500, если файл недоступен/повреждён
    console.error('[erudit] Не удалось прочитать историю партий:', err);
    return [];
  }
}

interface VersionContext {
  name: string;
  version: string;
  installMethod: InstallMethod;
  updateCommand: string;
  projectDir: string;
  repoUrl: string;
  commit: string | null;
  branch: string | null;
}

const REPO_URL = 'https://github.com/kizrrum/Scrabble';

/** Читает name/version из package.json в каталоге запуска. */
function readPackageInfo(): { name: string; version: string } {
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8');
    const pkg = JSON.parse(raw);
    return {
      name: typeof pkg.name === 'string' ? pkg.name : 'erudit',
      version: typeof pkg.version === 'string' ? pkg.version : '0.0.0',
    };
  } catch {
    return { name: 'erudit', version: '0.0.0' };
  }
}

/** Время сборки развёрнутого клиента из dist/build-info.json (фолбэк — mtime). */
function distBuildTime(): string | null {
  const distDir = path.join(process.cwd(), 'dist');
  try {
    const info = JSON.parse(fs.readFileSync(path.join(distDir, 'build-info.json'), 'utf8'));
    if (info && typeof info.buildTime === 'string') return info.buildTime;
  } catch {
    // build-info.json может отсутствовать (старая сборка) — используем mtime.
  }
  try {
    return fs.statSync(path.join(distDir, 'index.html')).mtime.toISOString();
  } catch {
    return null;
  }
}

/** Тихо (без ошибок в логах) считывает git-состояние рабочей копии. */
function readGitInfo(): { hasGit: boolean; commit: string | null; branch: string | null } {
  const hasGit = fs.existsSync(path.join(process.cwd(), '.git'));
  if (!hasGit) return { hasGit: false, commit: null, branch: null };
  const run = (cmd: string): string | null => {
    try {
      return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000 }).trim() || null;
    } catch {
      return null;
    }
  };
  return { hasGit: true, commit: run('git rev-parse --short HEAD'), branch: run('git rev-parse --abbrev-ref HEAD') };
}

/**
 * Разово определяет версию и способ установки этой инсталляции.
 * Вызывается один раз при старте, чтобы не дёргать git на каждый запрос.
 */
function detectVersionContext(): VersionContext {
  const pkg = readPackageInfo();
  const git = readGitInfo();
  const isPm2Runtime = Boolean(process.env.pm_id || process.env.PM2_HOME);
  const hasPm2Config = fs.existsSync(path.join(process.cwd(), 'ecosystem.config.cjs'));
  const isDocker = fs.existsSync('/.dockerenv') || process.env.container === 'docker';

  const installMethod = detectInstallMethod({
    hasGit: git.hasGit,
    isPm2Runtime,
    hasPm2Config,
    isDocker,
  });

  return {
    name: pkg.name,
    version: pkg.version,
    installMethod,
    updateCommand: buildUpdateCommand(installMethod, {
      projectDir: process.cwd(),
      branch: git.branch || undefined,
    }),
    projectDir: process.cwd(),
    repoUrl: REPO_URL,
    commit: git.commit,
    branch: git.branch,
  };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: '*' }
  });

  const PORT = Number(process.env.PORT) || 3002;

  // Версия и способ установки определяются один раз при старте — /api/version
  // отдаёт их мгновенно, а клиент сравнивает со своей версией сборки.
  // Время сборки dist читаем на каждый запрос: если сервер собран заново без
  // перезапуска (раздаёт свежий бандл), клиенты увидят это сразу.
  const versionContext = detectVersionContext();

  app.use(express.json());

  // Единый источник данных о комнатах: используется и REST-роутом, и
  // push-каналом socket.io, чтобы список комнат в одиночном режиме обновлялся
  // мгновенно, а не только по опросу.
  function listRooms() {
    const list: Array<{
      code: string;
      p1Name: string;
      p2Name: string;
      p1Score: number;
      p2Score: number;
      status: 'waiting' | 'active' | 'finished';
      created: number;
      turn: 'p1' | 'p2';
      p1Connected: boolean;
      p2Connected: boolean;
      spectatable: boolean;
    }> = [];

    for (const [code, room] of rooms.entries()) {
      list.push({
        code: room.code,
        p1Name: room.p1?.name || 'Игрок 1',
        p2Name: room.p2?.name || (room.status === 'waiting' ? 'Ожидание...' : 'Игрок 2'),
        p1Score: room.p1?.score || 0,
        p2Score: room.p2?.score || 0,
        status: room.status,
        created: room.created,
        turn: room.turn,
        p1Connected: room.p1?.connected ?? false,
        p2Connected: room.p2?.connected ?? false,
        // Смотреть можно любую незавершённую партию, где есть хотя бы один живой игрок.
        spectatable: room.status !== 'finished' && (room.p1?.connected === true || room.p2?.connected === true)
      });
    }

    return list;
  }

  // Рассылаем список активных комнат всем подключённым клиентам (в том числе
  // тем, кто сейчас играет в одиночном режиме — у них мигает кнопка PvP).
  function broadcastRoomsList() {
    io.emit('rooms_update', listRooms());
  }

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', activeRooms: rooms.size, version: versionContext.version });
  });

  // Сведения о версии/сборке/способе установки. Используется «О программе» и
  // проверкой обновлений: клиент сравнивает свою версию сборки с этой.
  app.get('/api/version', (req, res) => {
    res.json({
      name: versionContext.name,
      version: versionContext.version,
      serverBuildTime: distBuildTime(),
      installMethod: versionContext.installMethod,
      updateCommand: versionContext.updateCommand,
      projectDir: versionContext.projectDir,
      repoUrl: versionContext.repoUrl,
      commit: versionContext.commit,
      branch: versionContext.branch,
    });
  });

  app.get('/api/rooms', (req, res) => {
    res.json({ rooms: listRooms() });
  });

  app.get('/api/network-ip', (req, res) => {
    // 0. If client accessed via an IP host header (e.g. 192.168.1.177:3000)
    const hostHeader = (req.headers.host || '').split(':')[0];
    if (hostHeader && hostHeader !== 'localhost' && hostHeader !== '127.0.0.1' && /^\d+\.\d+\.\d+\.\d+$/.test(hostHeader)) {
      return res.json({ ip: hostHeader, port: PORT, source: 'host_header' });
    }

    const interfaces = os.networkInterfaces();

    // 1. On Windows, try to get active default gateway interface name
    if (process.platform === 'win32') {
      try {
        const psCmd = 'powershell -NoProfile -Command "(Get-NetRoute -DestinationPrefix 0.0.0.0/0 -ErrorAction SilentlyContinue | Get-NetIPInterface -ErrorAction SilentlyContinue).InterfaceAlias"';
        const output = execSync(psCmd, { encoding: 'utf8', timeout: 2000 }).trim();
        const lines = output.split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);

        for (const alias of lines) {
          if (!isLikelyPhysicalInterface(alias)) continue;
          if (interfaces[alias]) {
            const ipv4Info = interfaces[alias]?.find(iface => iface.family === 'IPv4' && !iface.internal);
            if (ipv4Info && ipv4Info.address && !ipv4Info.address.startsWith('127.')) {
              return res.json({ ip: ipv4Info.address, port: PORT, interface: alias });
            }
          }
        }
      } catch (e) {
        // Ignore PowerShell lookup error
      }

      try {
        const wmicCmd = 'wmic path Win32_NetworkAdapterConfiguration where "IPEnabled=True and DefaultIPGateway is not null" get InterfaceIndex /value';
        const indexOutput = execSync(wmicCmd, { encoding: 'utf8', timeout: 2000 });
        const matchIndex = indexOutput.match(/InterfaceIndex=(\d+)/);
        if (matchIndex) {
          const idx = matchIndex[1];
          const nameCmd = `wmic path Win32_NetworkAdapter where "InterfaceIndex=${idx}" get NetConnectionID /value`;
          const nameOutput = execSync(nameCmd, { encoding: 'utf8', timeout: 2000 });
          const matchName = nameOutput.match(/NetConnectionID=(.+)/);
          if (matchName) {
            const adapterName = matchName[1].trim();
            if (isLikelyPhysicalInterface(adapterName) && interfaces[adapterName]) {
              const ipv4Info = interfaces[adapterName]?.find(iface => iface.family === 'IPv4' && !iface.internal);
              if (ipv4Info && ipv4Info.address && !ipv4Info.address.startsWith('127.')) {
                return res.json({ ip: ipv4Info.address, port: PORT, interface: adapterName });
              }
            }
          }
        }
      } catch (e) {
        // Ignore WMIC lookup error
      }
    }

    // 1.5 On Linux / Darwin, try to get active default gateway IP via `ip route` or `hostname -I`
    if (process.platform === 'linux' || process.platform === 'darwin') {
      try {
        const routeOut = execSync('ip route get 1.1.1.1 2>/dev/null', { encoding: 'utf8', timeout: 2000 });
        const match = routeOut.match(/src\s+([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)/);
        if (match && match[1] && !match[1].startsWith('127.') && !isCarrierGradeNatIp(match[1])) {
          return res.json({ ip: match[1], port: PORT, source: 'linux_ip_route' });
        }
      } catch (e) {}

      try {
        const hostOut = execSync('hostname -I 2>/dev/null', { encoding: 'utf8', timeout: 2000 }).trim();
        const picked = pickLanFromList(hostOut.split(/\s+/));
        if (picked) return res.json({ ip: picked, port: PORT, source: 'hostname_i' });
      } catch (e) {}
    }

    // 2. Fallback filtering: skip virtual adapters and rank physical networks.
    //    selectLanIp уже включает запасной проход по всем адаптерам.
    const picked = selectLanIp(interfaces);
    if (picked) {
      return res.json({ ip: picked.ip, port: PORT, interface: picked.interface });
    }

    res.json({ ip: 'localhost', port: PORT });
  });

  // Game history: long-term records of finished games
  app.get('/api/history', (req, res) => {
    const requested = parseInt(String(req.query.limit || '50'), 10);
    const limit = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), 500) : 50;
    res.json({ history: readHistory(limit) });
  });

  app.post('/api/game-result', (req, res) => {
    const b = req.body || {};
    if (b.mode !== 'single' && b.mode !== 'pvp') {
      return res.status(400).json({ error: 'invalid mode' });
    }
    const myScore = Number(b.myScore);
    const oppScore = Number(b.oppScore);
    if (!Number.isFinite(myScore) || !Number.isFinite(oppScore)) {
      return res.status(400).json({ error: 'invalid score' });
    }
    const result =
      myScore > oppScore ? 'win' : myScore < oppScore ? 'loss' : 'draw';
    appendGameResult({
      mode: b.mode,
      myName: typeof b.myName === 'string' && b.myName.trim() ? b.myName.trim() : 'Игрок',
      oppName: typeof b.oppName === 'string' && b.oppName.trim() ? b.oppName.trim() : 'Соперник',
      myScore,
      oppScore,
      result
    });
    res.json({ ok: true });
  });

  function broadcastRoomState(room: Room) {
    if (room.p1?.id) {
      io.to(room.p1.id).emit('room_state_update', sanitizeRoomState(room, 'p1'));
    }
    if (room.p2?.id) {
      io.to(room.p2.id).emit('room_state_update', sanitizeRoomState(room, 'p2'));
    }
    io.to(room.code).emit('room_state_update_spectator', sanitizeRoomState(room, 'spectator'));
  }

  io.on('connection', (socket: Socket) => {
    let currentRoomCode: string | null = null;
    let currentPlayerRole: 'p1' | 'p2' | null = null;

    // Оборачиваем каждый обработчик в try/catch: один некорректный пакет
    // от клиента больше не может уронить весь процесс сервера.
    const safeOn = (event: string, handler: (...args: any[]) => void) => {
      socket.on(event, (...args: any[]) => {
        try {
          handler(...args);
        } catch (err) {
          console.error(`[erudit] Ошибка в обработчике "${event}":`, err);
        }
      });
    };

    safeOn('create_room', ({ playerName }: { playerName?: string } = {}, callback?: Function) => {
      const code = Math.random().toString(36).substring(2, 8).toUpperCase();
      const bag = generateLetterBag();
      const p1Rack = bag.splice(0, 7);
      const p1Token = 'p1_tok_' + Math.random().toString(36).substring(2) + Date.now().toString(36);

      const room: Room = {
        code,
        created: Date.now(),
        board: createEmptyBoard(),
        bag,
        turn: 'p1',
        p1: {
          id: socket.id,
          token: p1Token,
          role: 'p1',
          name: playerName || 'Игрок 1',
          score: 0,
          rack: p1Rack,
          connected: true,
          hints: 0
        },
        p2: null,
        moveHistory: [],
        chat: [{ sender: 'Система', text: `Комната ${code} создана. Ожидание соперника...`, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }],
        status: 'waiting',
        passCount: 0,
        hintTurn: null,
        reconnectTimers: {}
      };

      rooms.set(code, room);
      socket.join(code);
      currentRoomCode = code;
      currentPlayerRole = 'p1';

      broadcastRoomsList(); // новая комната — мигаем у всех, включая одиночный режим

      if (typeof callback === 'function') {
        callback({
          success: true,
          code,
          role: 'p1',
          token: p1Token,
          roomState: sanitizeRoomState(room, 'p1')
        });
      }
    });

    safeOn('join_room', ({ code, playerName, role, token }: { code: string; playerName?: string; role?: 'p1' | 'p2' | 'spectator'; token?: string } = { code: '' }, callback?: Function) => {
      const cleanCode = (code || '').trim().toUpperCase();
      const room = rooms.get(cleanCode);

      if (!room) {
        if (typeof callback === 'function') callback({ success: false, message: 'Комната не найдена' });
        return;
      }

      // Reconnect P1 if token matches P1's secret token
      if (room.p1 && ((token && room.p1.token === token) || (role === 'p1' && token === room.p1.token))) {
        room.p1.id = socket.id;
        room.p1.connected = true;
        if (playerName) room.p1.name = playerName;
        socket.join(cleanCode);
        currentRoomCode = cleanCode;
        currentPlayerRole = 'p1';

        if (room.reconnectTimers['p1']) {
          clearTimeout(room.reconnectTimers['p1']);
          delete room.reconnectTimers['p1'];
        }

        room.chat.push({
          sender: 'Система',
          text: `${room.p1.name} переподключился к игре.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });

        if (typeof callback === 'function') {
          callback({
            success: true,
            code: cleanCode,
            role: 'p1',
            token: room.p1.token,
            roomState: sanitizeRoomState(room, 'p1')
          });
        }
        broadcastRoomState(room);
        return;
      }

      // Reconnect P2 if token matches P2's secret token
      if (room.p2 && ((token && room.p2.token === token) || (role === 'p2' && token === room.p2.token))) {
        room.p2.id = socket.id;
        room.p2.connected = true;
        if (playerName) room.p2.name = playerName;
        socket.join(cleanCode);
        currentRoomCode = cleanCode;
        currentPlayerRole = 'p2';

        if (room.reconnectTimers['p2']) {
          clearTimeout(room.reconnectTimers['p2']);
          delete room.reconnectTimers['p2'];
        }

        room.chat.push({
          sender: 'Система',
          text: `${room.p2.name} переподключился к игре.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });

        if (typeof callback === 'function') {
          callback({
            success: true,
            code: cleanCode,
            role: 'p2',
            token: room.p2.token,
            roomState: sanitizeRoomState(room, 'p2')
          });
        }
        broadcastRoomState(room);
        return;
      }

      // If not reconnecting as P1 or P2, join as new P2 if room is waiting
      if (!room.p2) {
        const p2Rack = room.bag.splice(0, 7);
        const p2Token = 'p2_tok_' + Math.random().toString(36).substring(2) + Date.now().toString(36);
        room.p2 = {
          id: socket.id,
          token: p2Token,
          role: 'p2',
          name: playerName || 'Игрок 2',
          score: 0,
          rack: p2Rack,
          connected: true,
          hints: 0
        };
        room.status = 'active';
        socket.join(cleanCode);
        currentRoomCode = cleanCode;
        currentPlayerRole = 'p2';

        room.chat.push({
          sender: 'Система',
          text: `${room.p2.name} присоединился к игре! Игра началась.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });

        if (typeof callback === 'function') {
          callback({
            success: true,
            code: cleanCode,
            role: 'p2',
            token: p2Token,
            roomState: sanitizeRoomState(room, 'p2')
          });
        }
        broadcastRoomState(room);
        broadcastRoomsList(); // соперник подключился — комната стала полной
        return;
      }

      // If role is spectator or room is full, allow joining as spectator
      if (role === 'spectator') {
        socket.join(cleanCode);
        currentRoomCode = cleanCode;
        currentPlayerRole = null;

        room.chat.push({
          sender: 'Система',
          text: `${playerName || 'Зритель'} подключился к трансляции.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });

        if (typeof callback === 'function') {
          callback({
            success: true,
            code: cleanCode,
            role: 'spectator',
            roomState: sanitizeRoomState(room, 'spectator')
          });
        }
        broadcastRoomState(room);
        return;
      }

      if (typeof callback === 'function') callback({ success: false, message: 'Комната уже заполнена' });
    });

    safeOn('make_move', ({ code, role, placedTiles, moveScore, word, breakdown }: { code: string; role: 'p1' | 'p2'; placedTiles: PlacedTile[]; moveScore: number; word: string; breakdown?: string } = {} as any, callback?: Function) => {
      const room = rooms.get(code);
      if (!room) {
        if (typeof callback === 'function') callback({ success: false, message: 'Сессия не найдена' });
        return;
      }

      if (room.turn !== role) {
        if (typeof callback === 'function') callback({ success: false, message: 'Сейчас не ваш ход' });
        return;
      }

      if (room.status !== 'active') {
        if (typeof callback === 'function') callback({ success: false, message: 'Партия уже завершена' });
        return;
      }

      // Валидация хода: координаты должны быть целыми и в пределах доски,
      // иначе обращение к room.board[row][col] уронило бы процесс.
      const boardSize = room.board.length;
      const tiles = Array.isArray(placedTiles) ? placedTiles : [];
      const tilesValid = tiles.length > 0 && tiles.every((pt) =>
        pt && pt.tile && typeof pt.tile.id === 'string' &&
        Number.isInteger(pt.row) && Number.isInteger(pt.col) &&
        pt.row >= 0 && pt.row < boardSize && pt.col >= 0 && pt.col < boardSize
      );
      if (!tilesValid) {
        if (typeof callback === 'function') callback({ success: false, message: 'Некорректный ход' });
        return;
      }

      const safeScore = Number.isFinite(moveScore) ? Number(moveScore) : 0;
      const safeWord = typeof word === 'string' && word.trim() ? word : 'ход';

      const player = role === 'p1' ? room.p1 : room.p2;
      if (!player) return;

      // Update board
      for (const pt of tiles) {
        room.board[pt.row][pt.col] = pt.tile;
        // Remove from player's rack
        player.rack = player.rack.filter(t => t.id !== pt.tile.id);
      }

      // Replenish rack from bag
      const needed = 7 - player.rack.length;
      if (needed > 0 && room.bag.length > 0) {
        const drawn = room.bag.splice(0, Math.min(needed, room.bag.length));
        player.rack.push(...drawn);
      }

      player.score += safeScore;

      room.moveHistory.unshift({
        player: player.name,
        word: safeWord.toUpperCase(),
        points: safeScore,
        breakdown,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });

      // Switch turn
      room.passCount = 0;

      // End rule: bag empty and a player emptied their rack
      const finishedByBag = room.bag.length === 0 && (room.p1.rack.length === 0 || room.p2.rack.length === 0);
      if (finishedByBag) {
        finalizePvPGame(room);
        if (typeof callback === 'function') callback({ success: true, finished: true });
        return;
      }

      room.turn = role === 'p1' ? 'p2' : 'p1';
      room.hintTurn = null;

      broadcastRoomState(room);

      if (typeof callback === 'function') {
        callback({ success: true });
      }
    });

    safeOn('pass_turn', ({ code, role }: { code: string; role: 'p1' | 'p2' } = {} as any, callback?: Function) => {
      const room = rooms.get(code);
      if (!room || room.turn !== role) return;
      if (room.status !== 'active') return;

      room.passCount += 1;

      const player = role === 'p1' ? room.p1 : room.p2;

      room.moveHistory.unshift({
        player: player?.name || role,
        word: 'Пасс',
        points: 0,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });

      // End rule: 6 consecutive passes (3 rounds each player)
      if (room.passCount >= 6) {
        finalizePvPGame(room);
        if (typeof callback === 'function') callback({ success: true, finished: true });
        return;
      }

      room.turn = role === 'p1' ? 'p2' : 'p1';
      room.hintTurn = null;

      broadcastRoomState(room);

      if (typeof callback === 'function') callback({ success: true });
    });

    safeOn('swap_tiles', ({ code, role, tileIds }: { code: string; role: 'p1' | 'p2'; tileIds: string[] } = {} as any, callback?: Function) => {
      const room = rooms.get(code);
      if (!room || room.turn !== role) return;
      if (room.status !== 'active') return;

      const player = role === 'p1' ? room.p1 : room.p2;
      if (!player) return;

      const ids = Array.isArray(tileIds) ? tileIds : [];
      if (ids.length === 0) {
        if (typeof callback === 'function') callback({ success: false, message: 'Нечего менять' });
        return;
      }

      const swapped: TileData[] = [];
      player.rack = player.rack.filter(t => {
        if (ids.includes(t.id)) {
          swapped.push(t);
          return false;
        }
        return true;
      });

      // Put swapped back to bag
      room.bag.push(...swapped);
      // Shuffle bag
      for (let i = room.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [room.bag[i], room.bag[j]] = [room.bag[j], room.bag[i]];
      }

      // Draw new
      const drawn = room.bag.splice(0, Math.min(swapped.length, room.bag.length));
      player.rack.push(...drawn);

      room.passCount = 0;
      room.turn = role === 'p1' ? 'p2' : 'p1';
      room.hintTurn = null;

      room.moveHistory.unshift({
        player: player.name,
        word: `Обмен (${swapped.length} ф.)`,
        points: 0,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });

      broadcastRoomState(room);

      if (typeof callback === 'function') callback({ success: true });
    });

    // Фиксация использования подсказки: увеличиваем счётчик игрока, пишем
    // системное сообщение в чат (его видят соперник и зрители) и запись в
    // историю ходов — чтобы факт подсказки нельзя было скрыть.
    safeOn('hint_used', ({ code, role, word, score }: { code: string; role: 'p1' | 'p2'; word?: string; score?: number } = {} as any, callback?: Function) => {
      const room = rooms.get(code);
      if (!room || room.status !== 'active' || room.turn !== role) {
        if (typeof callback === 'function') callback({ success: false });
        return;
      }

      const player = role === 'p1' ? room.p1 : room.p2;
      if (!player) {
        if (typeof callback === 'function') callback({ success: false });
        return;
      }

      // Один раз за ход: повторные нажатия «Подсказка» не увеличивают счётчик,
      // даже если запрос отправлен в обход интерфейса.
      if (room.hintTurn === role) {
        if (typeof callback === 'function') callback({ success: true, hints: player.hints, duplicate: true });
        return;
      }

      player.hints += 1;
      room.hintTurn = role;

      const safeWord = typeof word === 'string' && word.trim() ? word.trim().toUpperCase() : '';
      const safeScore = Number.isFinite(score) ? Number(score) : 0;
      const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      room.chat.push({
        sender: 'Система',
        text: formatHintChatNotice(player.name, player.hints),
        timestamp
      });

      room.moveHistory.unshift({
        player: player.name,
        word: 'Подсказка',
        points: 0,
        breakdown: formatHintBreakdown(safeWord, safeScore, player.hints),
        time: timestamp
      });

      io.to(room.code).emit('chat_update', room.chat);
      broadcastRoomState(room);

      if (typeof callback === 'function') callback({ success: true, hints: player.hints });
    });

    safeOn('chat_message', ({ code, text }: { code: string; text: string } = {} as any) => {
      const room = rooms.get(code);
      if (!room || typeof text !== 'string' || !text.trim()) return;

      const player = socket.id === room.p1?.id ? room.p1 : socket.id === room.p2?.id ? room.p2 : null;
      const senderName = player ? player.name : 'Зритель';

      const msg: ChatMessage = {
        sender: senderName,
        text: text.slice(0, 500).trim(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      room.chat.push(msg);

      io.to(code).emit('chat_update', room.chat);
    });

    safeOn('disconnect', () => {
      if (currentRoomCode && currentPlayerRole) {
        const room = rooms.get(currentRoomCode);
        if (room) {
          const player = currentPlayerRole === 'p1' ? room.p1 : room.p2;
          if (player) {
            player.connected = false;
            room.chat.push({
              sender: 'Система',
              text: `${player.name} отключился. Если он не вернётся в течение ${RECONNECT_TIMEOUT_MS / 60000} мин, комната будет удалена.`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            });

            broadcastRoomState(room);
            broadcastRoomsList(); // игрок отключился — обновляем флаги connected

            // Auto-cleanup: if the player does not reconnect in time, delete the room.
            const role = currentPlayerRole;
            const existing = room.reconnectTimers[role];
            if (existing) clearTimeout(existing);
            room.reconnectTimers[role] = setTimeout(() => {
              const stillRoom = rooms.get(room.code);
              if (stillRoom) {
                const p = role === 'p1' ? stillRoom.p1 : stillRoom.p2;
                if (p && !p.connected) {
                  rooms.delete(room.code);
                  broadcastRoomsList(); // комната удалена — список меняется
                }
              }
            }, RECONNECT_TIMEOUT_MS);
          }
        }
      }
    });
  });

  function sanitizeRoomState(room: Room, viewerRole: 'p1' | 'p2' | 'spectator') {
    return {
      code: room.code,
      board: room.board,
      bagCount: room.bag.length,
      turn: room.turn,
      status: room.status,
      myRole: viewerRole,
      myRack: viewerRole === 'p1' ? room.p1?.rack || [] : viewerRole === 'p2' ? room.p2?.rack || [] : [],
      opponentRackCount: viewerRole === 'p1' ? room.p2?.rack.length || 0 : viewerRole === 'p2' ? room.p1?.rack.length || 0 : 0,
      p1: room.p1 ? { name: room.p1.name, score: room.p1.score, connected: room.p1.connected } : null,
      p2: room.p2 ? { name: room.p2.name, score: room.p2.score, connected: room.p2.connected } : null,
      hints: { p1: room.p1?.hints ?? 0, p2: room.p2?.hints ?? 0 },
      moveHistory: room.moveHistory,
      chat: room.chat
    };
  }

  function sumServerRack(rack: TileData[]): number {
    return rack.reduce((sum, t) => sum + t.points, 0);
  }

  function finalizePvPGame(room: Room) {
    if (room.status === 'finished' || !room.p1 || !room.p2) return;

    // Apply the official end-game rule: subtract leftover tiles from each score.
    room.p1.score -= sumServerRack(room.p1.rack);
    room.p2.score -= sumServerRack(room.p2.rack);
    room.status = 'finished';

    const p1Score = room.p1.score;
    const p2Score = room.p2.score;
    const result = p1Score > p2Score ? 'win' : p1Score < p2Score ? 'loss' : 'draw';
    room.winner = p1Score > p2Score ? room.p1.name : p1Score < p2Score ? room.p2.name : 'Ничья';

    appendGameResult({
      mode: 'pvp',
      myName: room.p1.name,
      oppName: room.p2.name,
      myScore: p1Score,
      oppScore: p2Score,
      result
    });

    room.moveHistory.unshift({
      player: 'Система',
      word: 'Конец игры',
      points: 0,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });

    room.chat.push({
      sender: 'Система',
      text: `Партия завершена. ${room.winner === 'Ничья' ? 'Ничья!' : `Победил: ${room.winner}`} Счёт: ${room.p1.name} ${p1Score} — ${room.p2.name} ${p2Score}.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });

    broadcastRoomState(room);
    broadcastRoomsList(); // партия завершена — статус комнаты сменился на finished
  }

  // Serve the app. Production is the default (so `node dist/server.cjs` works
  // everywhere, including pm2 on the NAS); development (Vite middleware with
  // HMR) is enabled explicitly via `npm run dev` / `--dev` / NODE_ENV=development.
  const distPath = path.join(process.cwd(), 'dist');
  const distIndex = path.join(distPath, 'index.html');
  const isDev = process.env.NODE_ENV !== 'production'
    && (process.argv.includes('--dev') || process.env.NODE_ENV === 'development');

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    if (!fs.existsSync(distIndex)) {
      console.error('❌ dist/index.html не найден. Сначала соберите проект: npm run build');
      process.exit(1);
    }
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(distIndex);
    });
  }

  // Единый обработчик ошибок Express: отдаём 500 вместо падения процесса
  // (например, при некорректном JSON в теле запроса).
  app.use((err: any, _req: any, res: any, _next: any) => {
    console.error('[erudit] Ошибка запроса:', err);
    if (!res.headersSent) res.status(500).json({ error: 'internal error' });
  });

  // Явная диагностика ошибок порта (например, EADDRINUSE в логах pm2).
  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`❌ Порт ${PORT} занят. Освободите его: pm2 delete scrabble; fuser -k ${PORT}/tcp`);
    } else {
      console.error('❌ Ошибка HTTP-сервера:', err);
    }
    process.exit(1);
  });

  // Корректное завершение по сигналам pm2 (SIGTERM/SIGINT).
  let shuttingDown = false;
  function shutdown(signal: string) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[erudit] ${signal}: завершаю работу...`);
    io.close();
    httpServer.close(() => process.exit(0));
    // Страховка, если сокеты не закроются вовремя
    setTimeout(() => process.exit(0), 5000).unref();
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => {
    console.error('[erudit] Необработанный отказ промиса:', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('[erudit] Необработанное исключение:', err);
    process.exit(1);
  });

  console.log(
    `[erudit] NODE_ENV=${process.env.NODE_ENV ?? '-'} PORT=${PORT} mode=${isDev ? 'dev' : 'prod'} ` +
    `cwd=${process.cwd()} dist=${fs.existsSync(distIndex)}`
  );

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server & Socket.io running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
