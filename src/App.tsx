import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { io, Socket } from 'socket.io-client';
import { Header } from './components/Header';
import { Scoreboard } from './components/Scoreboard';
import { Board } from './components/Board';
import { Rack } from './components/Rack';
import { TestRunnerModal } from './components/TestRunnerModal';
import { DictionaryModal } from './components/DictionaryModal';
import { RulesModal } from './components/RulesModal';
import { AboutModal } from './components/AboutModal';
import { UpdateBanner } from './components/UpdateBanner';
import { PvPModal } from './components/PvPModal';
import { StatsModal } from './components/StatsModal';
import { Toast, ToastMessage } from './components/Toast';
import { recordWordStats, recordGameResult, recordHintUsed } from './utils/statsStorage';

import {
  BoardCell,
  PlacedTile,
  PlayerRole,
  Tile,
  GameMode,
  PvPRoomState,
  ActiveRoomInfo,
  ChatMessage,
} from './types';
import {
  createEmptyBoard,
  isBoardEmpty,
  validateMove,
  findBestMoveForAI,
  computeFinalScores,
  determineGameEnd,
} from './utils/gameLogic';
import { buildLetterBag } from './constants/letters';
import { defaultDictionary } from './dictionary/gaddag';
import { formatHintBreakdown } from './utils/hintUtils';
import { diffFlashRoomCodes, newChatMessages, countUnreadFromOthers, lastUnreadSender, formatChatToast } from './utils/roomUtils';
import { isUpdateAvailable, type ServerVersionInfo } from './utils/versionUtils';

const SAVE_KEY = 'erudit_saved_game_v1';

// Версия и время сборки этого бандла — подставляются Vite (см. vite.config.ts).
const CLIENT_VERSION = __APP_VERSION__;
const CLIENT_BUILD_TIME = __APP_BUILD_TIME__;

function buildInitialSinglePlayerState() {
  const newBag = buildLetterBag();
  const initialHuman = newBag.splice(0, 7);
  const initialAi = newBag.splice(0, 7);

  return {
    board: createEmptyBoard(),
    bag: newBag,
    humanRack: initialHuman,
    aiRack: initialAi,
    humanScore: 0,
    aiScore: 0,
    currentPlayer: 'human' as PlayerRole,
    consecutivePasses: 0,
    gameOver: false,
    winnerMessage: '',
    moveHistory: [] as Array<{ player: string; word: string; points: number; time: string; breakdown?: string }>,
  };
}

function loadSavedGameState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (
        saved &&
        Array.isArray(saved.board) &&
        saved.board.length === 15 &&
        Array.isArray(saved.bag) &&
        Array.isArray(saved.humanRack) &&
        Array.isArray(saved.aiRack) &&
        typeof saved.humanScore === 'number' &&
        typeof saved.aiScore === 'number'
      ) {
        return {
          board: saved.board,
          bag: saved.bag,
          humanRack: saved.humanRack,
          aiRack: saved.aiRack,
          humanScore: saved.humanScore,
          aiScore: saved.aiScore,
          currentPlayer: (saved.currentPlayer === 'ai' ? 'ai' : 'human') as PlayerRole,
          consecutivePasses: typeof saved.consecutivePasses === 'number' ? saved.consecutivePasses : 0,
          gameOver: !!saved.gameOver,
          winnerMessage: typeof saved.winnerMessage === 'string' ? saved.winnerMessage : '',
          moveHistory: Array.isArray(saved.moveHistory)
            ? saved.moveHistory
            : ([] as Array<{ player: string; word: string; points: number; time: string; breakdown?: string }>),
        };
      }
    }
  } catch (e) {
    // Corrupted save -> ignore and start a fresh game
  }
  return buildInitialSinglePlayerState();
}

// Resolve the Socket.io server URL shown in the PvP dialog.
// On a real (public) host we always trust the current origin so that changing
// the domain needs no code changes and stale localStorage values are ignored.
// Only when running locally (localhost) do we honour a custom LAN server URL.
function resolveInitialServerUrl(): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const stored = (typeof window !== 'undefined' ? localStorage.getItem('erudit_server_url') : null) || '';
  const isLocalOrigin = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(origin);
  if (!isLocalOrigin) return origin;
  return stored || origin;
}

export default function App() {
  const [mode, setMode] = useState<GameMode>('single');

  // Initial single player state from storage or fresh build
  const [initialSingleState] = useState(() => loadSavedGameState());

  // Single Player State
  const [board, setBoard] = useState<BoardCell[][]>(initialSingleState.board);
  const [bag, setBag] = useState<Tile[]>(initialSingleState.bag);
  const [humanRack, setHumanRack] = useState<Tile[]>(initialSingleState.humanRack);
  const [aiRack, setAiRack] = useState<Tile[]>(initialSingleState.aiRack);
  const [humanScore, setHumanScore] = useState<number>(initialSingleState.humanScore);
  const [aiScore, setAiScore] = useState<number>(initialSingleState.aiScore);
  const [currentPlayer, setCurrentPlayer] = useState<PlayerRole>(initialSingleState.currentPlayer);
  const [consecutivePasses, setConsecutivePasses] = useState<number>(initialSingleState.consecutivePasses);
  const [singleMoveHistory, setSingleMoveHistory] = useState<Array<{ player: string; word: string; points: number; time: string; breakdown?: string }>>(initialSingleState.moveHistory);

  // PvP State
  const [pvpState, setPvpState] = useState<PvPRoomState | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState<string>(() => resolveInitialServerUrl());
  const socketRef = useRef<Socket | null>(null);

  // Список PvP-комнат, видимый даже в одиночном режиме (кнопка мигает).
  const [activeRooms, setActiveRooms] = useState<ActiveRoomInfo[]>([]);
  const [hasNewRoom, setHasNewRoom] = useState<boolean>(false);
  const knownRoomCodesRef = useRef<Set<string>>(new Set());
  const activeRoomsRef = useRef<ActiveRoomInfo[]>([]);
  const modeRef = useRef<GameMode>('single');

  // Непрочитанные сообщения чата комнаты (бейдж-счётчик на кнопке PvP + тост).
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const isPvPOpenRef = useRef<boolean>(false);
  const myNameRef = useRef<string>('');
  const lastSeenChatLenRef = useRef<number>(0);

  // Board interaction state
  const [selectedTile, setSelectedTile] = useState<Tile | null>(null);
  const [selectedBoardPos, setSelectedBoardPos] = useState<{ row: number; col: number } | null>(null);
  const [placedTiles, setPlacedTiles] = useState<PlacedTile[]>([]);
  const [hintCells, setHintCells] = useState<{ row: number; col: number }[]>([]);
  // Факт подсказки фиксируется один раз за ход (см. handleGetHint).
  const hintUsedThisTurnRef = useRef<boolean>(false);

  // Game over state
  const [gameOver, setGameOver] = useState<boolean>(initialSingleState.gameOver);
  const [winnerMessage, setWinnerMessage] = useState<string>(initialSingleState.winnerMessage);

  // Modals state
  const [isPvPOpen, setIsPvPOpen] = useState<boolean>(false);
  const [isStatsOpen, setIsStatsOpen] = useState<boolean>(false);
  const [isTestsOpen, setIsTestsOpen] = useState<boolean>(false);
  const [isDictOpen, setIsDictOpen] = useState<boolean>(false);
  const [isRulesOpen, setIsRulesOpen] = useState<boolean>(false);
  const [isAboutOpen, setIsAboutOpen] = useState<boolean>(false);

  // Проверка обновлений: сервер отдаёт свою версию/сборку (/api/version).
  // Если сервер новее открытой страницы — предлагаем обновиться.
  const [serverInfo, setServerInfo] = useState<ServerVersionInfo | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState<string | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = (text: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts(prev => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  };

  // Единая точка учёта входящих сообщений чата. Вызывается как из chat_update,
  // так и из room_state_update (сервер шлёт chat в обоих) — поэтому важно
  // запоминать длину ленты (lastSeenChatLenRef), иначе счётчик удвоится.
  // Счётчик и тост поднимаются только в PvP при закрытой модалке.
  const trackIncomingChat = (chat: ChatMessage[] | undefined) => {
    if (!Array.isArray(chat)) return;
    const fresh = newChatMessages(lastSeenChatLenRef.current, chat);
    lastSeenChatLenRef.current = chat.length;
    if (fresh.length === 0) return;

    if (modeRef.current === 'pvp' && !isPvPOpenRef.current) {
      const incoming = countUnreadFromOthers(fresh, myNameRef.current);
      if (incoming > 0) {
        setUnreadChatCount(prev => prev + incoming);
        showToast(formatChatToast(lastUnreadSender(fresh, myNameRef.current)), 'info');
      }
    }
  };

  // Socket.io initialization
  useEffect(() => {
    const socket = io();
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnectionError(null);
    });

    socket.on('connect_error', () => {
      setConnectionError('Сервер сетевой игры недоступен. Проверьте соединение.');
    });

    socket.on('room_state_update', (myState: PvPRoomState) => {
      if (!myState) return;
      setPvpState(myState);
      setBoard(myState.board);
      setHumanRack(myState.myRack);
      trackIncomingChat(myState.chat);

      const isSpectator = myState.myRole === 'spectator';
      const p1Score = myState.p1?.score || 0;
      const p2Score = myState.p2?.score || 0;
      const myScore = isSpectator || myState.myRole === 'p1' ? p1Score : p2Score;
      const oppScore = isSpectator || myState.myRole === 'p1' ? p2Score : p1Score;

      setHumanScore(myScore);
      setAiScore(oppScore);

      const isTurnMyTurn = !isSpectator && myState.turn === myState.myRole;
      setCurrentPlayer(isTurnMyTurn ? 'human' : 'ai');
      // В PvP ход приходит от сервера — сбрасываем разрешение на подсказку,
      // когда ход снова наш.
      if (isTurnMyTurn) hintUsedThisTurnRef.current = false;

      // The server finalizes the game (all tiles played or 6 passes in a row).
      // Behave exactly like the single-player game-over: show the winner and
      // lock the board so the game can't continue in limbo.
      if (myState.status === 'finished') {
        setGameOver(true);
        const scoreDetail = `Счёт: ${myScore} : ${oppScore}.`;
        if (myScore > oppScore) {
          setWinnerMessage(`Вы победили! (Конец партии) ${scoreDetail}`);
        } else if (oppScore > myScore) {
          setWinnerMessage(`Победил соперник! (Конец партии) ${scoreDetail}`);
        } else {
          setWinnerMessage(`Ничья! (Конец партии) ${scoreDetail}`);
        }
      } else {
        // Комната активна → партия идёт. Сбрасываем возможное «залипание»
        // gameOver от завершённой одиночной партии, иначе Board/Rack
        // остаются disabled и сделать ход невозможно.
        setGameOver(false);
        setWinnerMessage('');
      }
    });

    socket.on('room_state_update_spectator', (myState: PvPRoomState) => {
      if (myState) {
        setPvpState(prev => {
          if (prev?.myRole === 'spectator') {
            setBoard(myState.board);
            setHumanScore(myState.p1?.score || 0);
            setAiScore(myState.p2?.score || 0);
            setCurrentPlayer('ai'); // disables placing tiles for spectator
            if (myState.status === 'finished') {
              setGameOver(true);
              const a = myState.p1?.score || 0;
              const b = myState.p2?.score || 0;
              setWinnerMessage(a === b
                ? `Ничья! Счёт: ${a} : ${b}.`
                : `Партия завершена. Счёт: ${a} : ${b}.`);
            }
            return myState;
          }
          return prev;
        });
      }
    });

    socket.on('chat_update', (chatHistory) => {
      setPvpState(prev => prev ? { ...prev, chat: chatHistory } : null);
      trackIncomingChat(chatHistory);
    });

    // Список PvP-комнат приходит push-ом от сервера. В одиночном режиме это
    // включает мигание кнопки PvP и бейдж-счётчик, а также toast о новой комнате.
    socket.on('rooms_update', (list: ActiveRoomInfo[]) => {
      const next = Array.isArray(list) ? list : [];

      const flashed = diffFlashRoomCodes(activeRoomsRef.current, next);
      const brandNew = flashed.filter(code => !knownRoomCodesRef.current.has(code));

      activeRoomsRef.current = next;
      setActiveRooms(next);

      // Индикатор новых комнат — только в одиночном режиме. В PvP мы уже в
      // комнате, и своя же комната не должна поднимать мигание/бейдж.
      if (brandNew.length > 0 && modeRef.current === 'single') {
        setHasNewRoom(true);
        showToast(`🆕 Создана PvP комната ${brandNew[0]} — можно посмотреть!`, 'info');
      }

      for (const room of next) {
        knownRoomCodesRef.current.add(room.code);
      }
    });

    // Auto-join room if URL has ?room=XYZ or stored in localStorage
    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('room') || localStorage.getItem('erudit_pvp_room_code');
    if (roomParam) {
      setIsPvPOpen(true);
      const cleanRoom = roomParam.trim().toUpperCase();
      const savedName = localStorage.getItem('erudit_player_name') || 'Игрок';
      const savedRole = localStorage.getItem('erudit_pvp_role') || undefined;
      const savedToken = localStorage.getItem(`erudit_pvp_token_${cleanRoom}`) || undefined;

      socket.emit('join_room', { code: cleanRoom, playerName: savedName, role: savedRole, token: savedToken }, (response: any) => {
        if (response.success && response.roomState) {
          setMode('pvp');
          setPvpState(response.roomState);
          // Вход в PvP: сбрасываем gameOver, оставшийся от одиночной партии,
          // иначе поле и рука останутся заблокированными. Ниже, если комната
          // уже завершена, флаг выставится заново по статусу сервера.
          setGameOver(false);
          setWinnerMessage('');
          setBoard(response.roomState.board);
          setHumanRack(response.roomState.myRack);
          if (response.roomState.myRole === 'p1') {
            setHumanScore(response.roomState.p1?.score || 0);
            setAiScore(response.roomState.p2?.score || 0);
          } else {
            setHumanScore(response.roomState.p2?.score || 0);
            setAiScore(response.roomState.p1?.score || 0);
          }
          setCurrentPlayer(response.roomState.turn === response.roomState.myRole ? 'human' : 'ai');
          if (response.roomState.status === 'finished') {
            const isSpectator = response.roomState.myRole === 'spectator';
            const p1s = response.roomState.p1?.score || 0;
            const p2s = response.roomState.p2?.score || 0;
            const myS = isSpectator || response.roomState.myRole === 'p1' ? p1s : p2s;
            const oppS = isSpectator || response.roomState.myRole === 'p1' ? p2s : p1s;
            setGameOver(true);
            setWinnerMessage(myS === oppS
              ? `Ничья! Счёт: ${myS} : ${oppS}.`
              : myS > oppS
              ? `Вы победили! (Конец партии) Счёт: ${myS} : ${oppS}.`
              : `Победил соперник! (Конец партии) Счёт: ${myS} : ${oppS}.`);
          }
          localStorage.setItem('erudit_pvp_room_code', response.code);
          if (response.role) localStorage.setItem('erudit_pvp_role', response.role);
          if (response.token) localStorage.setItem(`erudit_pvp_token_${response.code}`, response.token);
          const newUrl = `${window.location.pathname}?room=${response.code}`;
          window.history.replaceState(null, '', newUrl);
          showToast(`Подключено к PvP комнате ${response.code}`, 'success');
        } else {
          localStorage.removeItem('erudit_pvp_room_code');
          localStorage.removeItem('erudit_pvp_role');
          window.history.replaceState(null, '', window.location.pathname);
          showToast(`Комната не активна: ${response.message || 'Ошибка подключения'}`, 'warning');
        }
      });
    }

    return () => {
      socket.disconnect();
    };
  }, []);

  // Держим актуальный режим в ref — обработчик rooms_update читает его без ре-подписки.
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // Fallback-опрос /api/rooms: если push-событие потеряно или сокет переподключился,
  // список не «застынет». Опрашиваем только когда вкладка видима.
  useEffect(() => {
    const pullRooms = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      fetch('/api/rooms')
        .then(res => res.json())
        .then(data => {
          if (data && Array.isArray(data.rooms)) {
            const next = data.rooms as ActiveRoomInfo[];
            const flashed = diffFlashRoomCodes(activeRoomsRef.current, next);
            const brandNew = flashed.filter(code => !knownRoomCodesRef.current.has(code));
            activeRoomsRef.current = next;
            setActiveRooms(next);
            if (brandNew.length > 0 && modeRef.current === 'single') {
              setHasNewRoom(true);
              showToast(`🆕 Создана PvP комната ${brandNew[0]} — можно посмотреть!`, 'info');
            }
            for (const room of next) knownRoomCodesRef.current.add(room.code);
          }
        })
        .catch(() => {});
    };

    pullRooms();
    const interval = setInterval(pullRooms, 15000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') pullRooms();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Проверка версии сервера. Опрашиваем при показе вкладки (и раз в минуту,
  // пока она открыта): если сервер обновили, клиент предложит перезагрузиться,
  // не требуя, чтобы игрок сам догадался нажать F5.
  useEffect(() => {
    const pullVersion = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      fetch('/api/version')
        .then(res => (res.ok ? res.json() : null))
        .then((data: ServerVersionInfo | null) => {
          if (data && typeof data.version === 'string') setServerInfo(data);
        })
        .catch(() => {});
    };

    pullVersion();
    const interval = setInterval(pullVersion, 60000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') pullVersion();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Подпись текущей серверной сборки. Позволяет «запомнить» отклонённый баннер:
  // он не всплывёт снова, пока не появится следующая новая версия.
  const updateSignature = serverInfo ? `${serverInfo.version}|${serverInfo.serverBuildTime ?? ''}` : '';
  const updateAvailable = isUpdateAvailable({
    clientVersion: CLIENT_VERSION,
    clientBuildTime: CLIENT_BUILD_TIME,
    serverVersion: serverInfo?.version ?? null,
    serverBuildTime: serverInfo?.serverBuildTime ?? null,
  });
  const showUpdateBanner = updateAvailable && updateSignature !== updateDismissed;

  const reloadPage = () => {
    window.location.reload();
  };

  // Открытие списка PvP снимает мигание (игрок увидел комнаты).
  useEffect(() => {
    if (isPvPOpen) {
      setHasNewRoom(false);
      for (const room of activeRoomsRef.current) knownRoomCodesRef.current.add(room.code);
    }
  }, [isPvPOpen]);

  // Синхронизируем ref-ы, читаемые обработчиками сокета без ре-подписки.
  useEffect(() => {
    isPvPOpenRef.current = isPvPOpen;
    // Игрок открыл модалку — чат прочитан: счётчик непрочитанных сбрасывается.
    if (isPvPOpen) {
      setUnreadChatCount(0);
      lastSeenChatLenRef.current = pvpState?.chat?.length ?? lastSeenChatLenRef.current;
    }
  }, [isPvPOpen]);

  // Имя игрока в текущей комнате нужно, чтобы не считать свои сообщения входящими.
  useEffect(() => {
    if (mode === 'pvp' && pvpState) {
      // У зрителя нет своего имени в комнате — считаем входящими сообщения обоих.
      myNameRef.current = pvpState.myRole === 'spectator'
        ? ''
        : (pvpState.myRole === 'p1' ? pvpState.p1?.name : pvpState.p2?.name) || '';
      // Новая комната/смена комнаты — лента начинается заново.
      if (lastSeenChatLenRef.current > (pvpState.chat?.length ?? 0)) {
        lastSeenChatLenRef.current = 0;
      }
    } else {
      myNameRef.current = '';
      lastSeenChatLenRef.current = 0;
    }
  }, [mode, pvpState]);

  // Initialize Single Player Game
  const startNewGame = () => {
    hintUsedThisTurnRef.current = false;
    if (mode === 'pvp') {
      socketRef.current?.emit('create_room', { playerName: localStorage.getItem('erudit_player_name') || 'Игрок 1' });
      showToast('Создана новая PvP комната.', 'info');
      return;
    }

    const newBag = buildLetterBag();
    const initialHuman = newBag.splice(0, 7);
    const initialAi = newBag.splice(0, 7);
    const emptyBoard = createEmptyBoard();

    setBoard(emptyBoard);
    setBag(newBag);
    setHumanRack(initialHuman);
    setAiRack(initialAi);
    setHumanScore(0);
    setAiScore(0);
    setCurrentPlayer('human');
    setSelectedTile(null);
    setSelectedBoardPos(null);
    setPlacedTiles([]);
    setHintCells([]);
    setGameOver(false);
    setWinnerMessage('');
    setConsecutivePasses(0);
    setSingleMoveHistory([]);

    const newState = {
      board: emptyBoard,
      bag: newBag,
      humanRack: initialHuman,
      aiRack: initialAi,
      humanScore: 0,
      aiScore: 0,
      currentPlayer: 'human',
      gameOver: false,
      winnerMessage: '',
      consecutivePasses: 0,
      moveHistory: [],
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(newState));

    showToast('Новая игра началась! Ваш ход.', 'success');
  };

  // Auto-save single player state to localStorage on state changes
  useEffect(() => {
    if (mode === 'single' && board && board.length === 15) {
      const fullHumanRack = [
        ...humanRack,
        ...placedTiles.map(pt => pt.tile)
      ];
      const stateToSave = {
        board,
        bag,
        humanRack: fullHumanRack,
        aiRack,
        humanScore,
        aiScore,
        currentPlayer,
        gameOver,
        winnerMessage,
        consecutivePasses,
        moveHistory: singleMoveHistory,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(stateToSave));
    }
  }, [board, bag, humanRack, placedTiles, aiRack, humanScore, aiScore, currentPlayer, gameOver, winnerMessage, consecutivePasses, singleMoveHistory, mode]);

  // Single Player AI Logic
  useEffect(() => {
    if (mode === 'single' && currentPlayer === 'ai' && !gameOver) {
      const timer = setTimeout(() => {
        executeAiTurn();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [currentPlayer, gameOver, mode]);

  const executeAiTurn = () => {
    const bestMove = findBestMoveForAI(board, aiRack, defaultDictionary, 'hard');

    if (!bestMove) {
      const newPassCount = consecutivePasses + 1;
      setConsecutivePasses(newPassCount);
      showToast('ИИ не нашёл подходящих ходов и пропускает ход.', 'warning');
      checkEndGame(bag, humanRack, aiRack, newPassCount);
      switchTurn();
      return;
    }

    const newBoard = board.map(r => [...r]);
    const remainingAiRack = [...aiRack];

    for (const p of bestMove.placedTiles) {
      newBoard[p.row][p.col] = {
        id: p.tile.id,
        letter: p.tile.letter,
        points: p.tile.points,
        playerOwner: 'ai',
      };
      const idx = remainingAiRack.findIndex(t => t.id === p.tile.id);
      if (idx !== -1) remainingAiRack.splice(idx, 1);
    }

    const tilesNeeded = 7 - remainingAiRack.length;
    const currentBag = [...bag];
    const drawnTiles = currentBag.splice(0, tilesNeeded);

    const newAiScore = aiScore + bestMove.score;
    setBoard(newBoard);
    setBag(currentBag);
    setAiRack([...remainingAiRack, ...drawnTiles]);
    setAiScore(newAiScore);
    setConsecutivePasses(0); // Valid move resets pass counter

    const breakdownStr = bestMove.breakdownDetails?.join(' | ') || '';
    setSingleMoveHistory(prev => [
      {
        player: 'ИИ Соперник',
        word: bestMove.word.toUpperCase(),
        points: bestMove.score,
        breakdown: breakdownStr,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      },
      ...prev
    ]);

    showToast(
      `🤖 ИИ выложил слово "${bestMove.word.toUpperCase()}" (+${bestMove.score} очков)!`,
      'info'
    );

    checkEndGame(currentBag, humanRack, [...remainingAiRack, ...drawnTiles], 0, humanScore, newAiScore);
    switchTurn();
  };

  const switchTurn = () => {
    // Новый ход — снова можно один раз воспользоваться подсказкой.
    hintUsedThisTurnRef.current = false;
    setCurrentPlayer(prev => (prev === 'human' ? 'ai' : 'human'));
  };

  const checkEndGame = (
    currentBag: Tile[],
    hRack: Tile[],
    aRack: Tile[],
    passCount: number = consecutivePasses,
    latestHumanScore: number = humanScore,
    latestAiScore: number = aiScore
  ) => {
    const endReason = determineGameEnd(currentBag.length, hRack.length, aRack.length, passCount);
    if (!endReason) return;

    const { hDeduction, aDeduction, finalHumanScore, finalAiScore } = computeFinalScores(
      latestHumanScore,
      latestAiScore,
      hRack,
      aRack
    );

    setGameOver(true);
    const isPassEnd = endReason === 'pass';
    const reason = isPassEnd ? ' (Игроки пропустили ход 3 раза подряд)' : ' (Все фишки сыграны)';
    recordGameResult(mode, finalHumanScore, finalAiScore, finalHumanScore > finalAiScore);

      // Persist single-player games to the server's long-term CSV history.
      // PvP games are recorded server-side by the room itself, so only do this here.
      if (mode === 'single') {
        const playerName = localStorage.getItem('erudit_player_name')?.trim() || 'Игрок';
        fetch('/api/game-result', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'single',
            myName: playerName,
            oppName: 'ИИ Соперник',
            myScore: finalHumanScore,
            oppScore: finalAiScore
          })
        }).catch(() => {
          // Non-fatal: if the server is unavailable, silently skip the write.
        });
      }

      // Log the end-game leftover-tile deduction into the move history for transparency
      if (mode === 'single') {
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setSingleMoveHistory(prev => [
          ...(hDeduction > 0
            ? [{
                player: 'Вы',
                word: 'Вычет фишек',
                points: -hDeduction,
                time: now,
                breakdown: hRack.map(t => `${t.letter}(${t.points})`).join(' + ') + ` = ${hDeduction} | Вычтено из вашего счёта: ${hDeduction} очков`
              }]
            : []),
          ...(aDeduction > 0
            ? [{
                player: 'ИИ Соперник',
                word: 'Вычет фишек',
                points: -aDeduction,
                time: now,
                breakdown: aRack.map(t => `${t.letter}(${t.points})`).join(' + ') + ` = ${aDeduction} | Вычтено из счёта соперника: ${aDeduction} очков`
              }]
            : []),
          ...prev
        ]);
      }

      const scoreDetail = `Счёт с учётом вычета оставшихся фишек: Вы ${finalHumanScore}, Соперник ${finalAiScore}.`;

      if (finalHumanScore > finalAiScore) {
        setWinnerMessage(`Вы победили!${reason} ${scoreDetail}`);
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      } else if (finalAiScore > finalHumanScore) {
        setWinnerMessage(`Победил соперник!${reason} ${scoreDetail}`);
      } else {
        setWinnerMessage(`Ничья!${reason} ${scoreDetail}`);
      }
  };

  // PvP Socket Actions
  const handleCreatePvPRoom = (playerName: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit('create_room', { playerName }, (res: any) => {
      if (res.success) {
        setMode('pvp');
        setPvpState(res.roomState);
        setGameOver(false);
        setWinnerMessage('');
        localStorage.setItem('erudit_pvp_room_code', res.code);
        localStorage.setItem('erudit_pvp_role', 'p1');
        if (res.token) localStorage.setItem(`erudit_pvp_token_${res.code}`, res.token);
        const newUrl = `${window.location.pathname}?room=${res.code}`;
        window.history.replaceState(null, '', newUrl);
        showToast(`Создана PvP комната ${res.code}. Поделитесь ссылкой для игры!`, 'success');
      } else {
        showToast(`Ошибка: ${res.message}`, 'error');
      }
    });
  };

  const handleJoinPvPRoom = (code: string, playerName: string) => {
    if (!socketRef.current) return;
    const cleanCode = code.trim().toUpperCase();
    const storedToken = localStorage.getItem(`erudit_pvp_token_${cleanCode}`) || undefined;
    socketRef.current.emit('join_room', { code: cleanCode, playerName, token: storedToken }, (res: any) => {
      if (res.success) {
        setMode('pvp');
        setPvpState(res.roomState);
        setGameOver(false);
        setWinnerMessage('');
        localStorage.setItem('erudit_pvp_room_code', res.code);
        localStorage.setItem('erudit_pvp_role', res.role || 'p2');
        if (res.token) localStorage.setItem(`erudit_pvp_token_${res.code}`, res.token);
        const newUrl = `${window.location.pathname}?room=${res.code}`;
        window.history.replaceState(null, '', newUrl);
        showToast(`Успешный вход в комнату ${res.code}!`, 'success');
      } else {
        showToast(`Ошибка: ${res.message}`, 'error');
      }
    });
  };

  const handleSpectatePvPRoom = (code: string) => {
    if (!socketRef.current) return;
    const cleanCode = code.trim().toUpperCase();
    socketRef.current.emit('join_room', { code: cleanCode, playerName: 'Зритель', role: 'spectator' }, (res: any) => {
      if (res.success && res.roomState) {
        setMode('pvp');
        setPvpState(res.roomState);
        setGameOver(false);
        setWinnerMessage('');
        setBoard(res.roomState.board);
        setHumanRack([]);
        setHumanScore(res.roomState.p1?.score || 0);
        setAiScore(res.roomState.p2?.score || 0);
        setCurrentPlayer('ai'); // disable placing tiles
        localStorage.setItem('erudit_pvp_room_code', res.code);
        localStorage.setItem('erudit_pvp_role', 'spectator');
        const newUrl = `${window.location.pathname}?room=${res.code}`;
        window.history.replaceState(null, '', newUrl);
        showToast(`Вы подключились как зритель к комнате ${res.code}`, 'info');
      } else {
        showToast(`Ошибка подключения: ${res.message}`, 'error');
      }
    });
  };

  const handleSendChat = (text: string) => {
    if (!pvpState || !socketRef.current) return;
    socketRef.current.emit('chat_message', { code: pvpState.code, text });
  };

  const handleLeavePvP = () => {
    setMode('single');
    setPvpState(null);
    const currentCode = localStorage.getItem('erudit_pvp_room_code');
    if (currentCode) {
      localStorage.removeItem(`erudit_pvp_token_${currentCode}`);
    }
    localStorage.removeItem('erudit_pvp_room_code');
    localStorage.removeItem('erudit_pvp_role');
    window.history.replaceState(null, '', window.location.pathname);
    startNewGame();
    showToast('Вы переключились в одиночный режим.', 'info');
  };

  // Cell Interaction
  const handleCellClick = (row: number, col: number) => {
    if (gameOver) return;
    if (mode === 'single' && currentPlayer !== 'human') return;
    if (mode === 'pvp' && pvpState?.turn !== pvpState?.myRole) {
      showToast('Сейчас ход вашего соперника!', 'warning');
      return;
    }

    // If clicking cell where a tile was placed in current turn -> recall to rack
    const existingIndex = placedTiles.findIndex(p => p.row === row && p.col === col);
    if (existingIndex !== -1) {
      const removed = placedTiles[existingIndex];
      const newPlaced = [...placedTiles];
      newPlaced.splice(existingIndex, 1);

      setPlacedTiles(newPlaced);
      setHumanRack(prev => [...prev, removed.tile]);
      setSelectedBoardPos(null);
      return;
    }

    if (board[row][col] !== null) {
      showToast('Эта клетка уже занята!', 'warning');
      return;
    }

    if (selectedTile) {
      setPlacedTiles(prev => [...prev, { row, col, tile: selectedTile }]);
      setHumanRack(prev => prev.filter(t => t.id !== selectedTile.id));
      setSelectedTile(null);
      setHintCells([]);
    }
  };

  const handleCellDrop = (row: number, col: number, draggedTile?: Tile) => {
    if (gameOver) return;
    if (mode === 'single' && currentPlayer !== 'human') return;
    if (mode === 'pvp' && pvpState?.turn !== pvpState?.myRole) {
      showToast('Сейчас ход вашего соперника!', 'warning');
      return;
    }

    if (board[row][col] !== null) {
      showToast('Эта клетка уже занята!', 'warning');
      return;
    }

    const tileToPlace = draggedTile || selectedTile;
    if (tileToPlace) {
      setPlacedTiles(prev => [...prev.filter(p => !(p.row === row && p.col === col)), { row, col, tile: tileToPlace }]);
      setHumanRack(prev => prev.filter(t => t.id !== tileToPlace.id));
      setSelectedTile(null);
      setHintCells([]);
    }
  };

  // Confirm Move
  const handleConfirmMove = () => {
    if (placedTiles.length === 0) {
      showToast('Сначала выложите буквы на доску!', 'warning');
      return;
    }

    const firstMove = isBoardEmpty(board);
    const result = validateMove(board, placedTiles, firstMove, defaultDictionary);

    if (!result.valid) {
      showToast(`❌ ${result.reason || 'Недопустимый ход'}`, 'error');
      return;
    }

    if (mode === 'pvp') {
      if (!pvpState || !socketRef.current) return;

      const mainWord = result.wordsFormed[0] || 'ХОД';
      const breakdownText = result.breakdownDetails?.join(' | ') || '';
      socketRef.current.emit(
        'make_move',
        {
          code: pvpState.code,
          role: pvpState.myRole,
          placedTiles,
          moveScore: result.score,
          word: mainWord,
          breakdown: breakdownText
        },
        (res: any) => {
          if (res.success) {
            setPlacedTiles([]);
            setSelectedTile(null);
            showToast(`✅ Ход зафиксирован! (+${result.score} очков)`, 'success');
          } else {
            showToast(`Ошибка хода: ${res.message}`, 'error');
          }
        }
      );
      return;
    }

    // Single Player Commit
    const newBoard = board.map(r => [...r]);
    for (const p of placedTiles) {
      newBoard[p.row][p.col] = {
        id: p.tile.id,
        letter: p.tile.letter,
        points: p.tile.points,
        playerOwner: 'human',
      };
    }

    const tilesNeeded = 7 - humanRack.length;
    const currentBag = [...bag];
    const drawnTiles = currentBag.splice(0, tilesNeeded);

    const newHumanScore = humanScore + result.score;

    setBoard(newBoard);
    setBag(currentBag);
    setHumanRack(prev => [...prev, ...drawnTiles]);
    setHumanScore(newHumanScore);
    setPlacedTiles([]);
    setSelectedTile(null);
    setHintCells([]);
    setConsecutivePasses(0); // Reset consecutive passes on valid move
    hintUsedThisTurnRef.current = false;

    const mainWordStr = result.wordsFormed.join(', ');
    const breakdownStr = result.breakdownDetails?.join(' | ') || '';
    setSingleMoveHistory(prev => [
      {
        player: 'Вы',
        word: mainWordStr,
        points: result.score,
        breakdown: breakdownStr,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      },
      ...prev
    ]);

    // Record analytics stats
    recordWordStats(result.wordsFormed, result.score);

    showToast(
      `✅ Вы составили: ${result.wordsFormed.join(', ')} (+${result.score} очков)`,
      'success'
    );

    if (result.score >= 40) {
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
    }

    checkEndGame(currentBag, [...humanRack, ...drawnTiles], aiRack, 0, newHumanScore, aiScore);
    switchTurn();
  };

  const handleRecallTiles = () => {
    if (placedTiles.length === 0) return;
    const recalledTiles = placedTiles.map(p => p.tile);
    setHumanRack(prev => [...prev, ...recalledTiles]);
    setPlacedTiles([]);
    setSelectedTile(null);
    showToast('Фишки возвращены в руку.', 'info');
  };

  const handleShuffleRack = () => {
    setHumanRack(prev => {
      const shuffled = [...prev];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled;
    });
  };

  const handleExchangeTiles = () => {
    if (mode === 'pvp') {
      if (!pvpState || !socketRef.current) return;
      const tileIds = humanRack.map(t => t.id);
      socketRef.current.emit('swap_tiles', { code: pvpState.code, role: pvpState.myRole, tileIds }, () => {
        showToast('Вы обменяли фишки в мешок.', 'info');
      });
      return;
    }

    if (bag.length < 7) {
      showToast('В мешке недостаточно фишек для обмена (нужно минимум 7).', 'warning');
      return;
    }

    if (placedTiles.length > 0) handleRecallTiles();

    const currentBag = [...bag];
    const currentRack = [...humanRack];

    currentBag.push(...currentRack);
    for (let i = currentBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [currentBag[i], currentBag[j]] = [currentBag[j], currentBag[i]];
    }

    const newHumanRack = currentBag.splice(0, 7);
    setBag(currentBag);
    setHumanRack(newHumanRack);

    const newPassCount = consecutivePasses + 1;
    setConsecutivePasses(newPassCount);
    showToast('Фишки успешно обменены. Ход переходит к ИИ.', 'info');
    checkEndGame(currentBag, newHumanRack, aiRack, newPassCount);
    switchTurn();
  };

  const handlePassTurn = () => {
    if (gameOver) return;

    if (mode === 'pvp') {
      if (!pvpState || !socketRef.current) return;
      socketRef.current.emit('pass_turn', { code: pvpState.code, role: pvpState.myRole }, (res: any) => {
        if (res?.success) {
          setPlacedTiles([]);
          setSelectedTile(null);
          showToast('Вы пропустили ход.', 'warning');
        }
      });
      return;
    }

    if (placedTiles.length > 0) handleRecallTiles();

    const newPassCount = consecutivePasses + 1;
    setConsecutivePasses(newPassCount);
    showToast('Вы пропустили ход. Ход переходит к ИИ.', 'warning');
    checkEndGame(bag, humanRack, aiRack, newPassCount, humanScore, aiScore);
    switchTurn();
  };

  const handleGetHint = () => {
    if (gameOver) return;

    const best = findBestMoveForAI(board, humanRack, defaultDictionary, 'hard');
    if (!best) {
      showToast('Подходящие ходы не найдены.', 'warning');
      return;
    }

    const cells = best.placedTiles.map(p => ({ row: p.row, col: p.col }));
    setHintCells(cells);
    showToast(
      `💡 Подсказка: Вы можете выложить "${best.word.toUpperCase()}" на ${best.score} очков!`,
      'info'
    );

    // Повторные нажатия в рамках одного хода только обновляют подсветку — факт
    // подсказки фиксируется один раз за ход, чтобы не раздувать счётчик и чат.
    if (hintUsedThisTurnRef.current) return;
    hintUsedThisTurnRef.current = true;

    // Локальная статистика игрока (localStorage).
    recordHintUsed();

    const hintedWord = best.word.toUpperCase();
    const hintScore = best.score;

    if (mode === 'pvp') {
      if (!pvpState || !socketRef.current) return;
      socketRef.current.emit('hint_used', {
        code: pvpState.code,
        role: pvpState.myRole,
        word: hintedWord,
        score: hintScore
      });
      showToast('💡 Подсказка зафиксирована — её увидят соперник и зрители.', 'warning');
      return;
    }

    setSingleMoveHistory(prev => [
      {
        player: 'Вы',
        word: 'Подсказка',
        points: 0,
        breakdown: formatHintBreakdown(hintedWord, hintScore),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      },
      ...prev
    ]);
    showToast('💡 Факт использования подсказки зафиксирован в истории.', 'warning');
  };

  const isMyTurn = mode === 'single' ? currentPlayer === 'human' : pvpState?.turn === pvpState?.myRole;
  // «Игра окончена» в контексте текущей сцены: в сингле — свой флаг, в PvP —
  // только статус комнаты от сервера. Исключает протечку gameOver из сингла в PvP.
  const sceneGameOver = mode === 'single' ? gameOver : pvpState?.status === 'finished';

  return (
    <div className="h-dvh overflow-y-auto bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-900 via-emerald-950 to-slate-950 text-emerald-50 flex flex-col font-sans select-none pb-[max(env(safe-area-inset-bottom),0.5rem)] lg:h-auto lg:min-h-screen lg:overflow-visible lg:pb-10">
      {/* Top Navigation Bar */}
      <Header
        mode={mode}
        pvpCode={pvpState?.code}
        activeRoomsCount={activeRooms.length}
        hasNewRoom={hasNewRoom}
        unreadChatCount={unreadChatCount}
        onOpenPvPModal={() => setIsPvPOpen(true)}
        onOpenStats={() => setIsStatsOpen(true)}
        onOpenTests={() => setIsTestsOpen(true)}
        onOpenDictionary={() => setIsDictOpen(true)}
        onOpenRules={() => setIsRulesOpen(true)}
        onOpenAbout={() => setIsAboutOpen(true)}
        onNewGame={startNewGame}
      />

      {/* Main Game Stage */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto px-2 sm:px-4 py-1 sm:py-2 lg:py-4 flex flex-col lg:flex-row items-center lg:items-start justify-center gap-3 lg:gap-6">
        {/* Primary 15x15 Scrabble Board */}
        <div className="w-full lg:flex-1 max-w-[96vw] lg:max-w-[min(82vh,850px)] aspect-square flex justify-center items-center shrink-0">
          <Board
            board={board}
            placedTiles={placedTiles}
            selectedBoardPos={selectedBoardPos}
            hintCells={hintCells}
            onCellClick={handleCellClick}
            onCellDrop={handleCellDrop}
            disabled={!isMyTurn || sceneGameOver}
          />
        </div>

        {/* Side Control Panel (Scoreboard & Rack) */}
        <div className="w-full max-w-[min(96vw,500px)] lg:w-[380px] xl:w-[420px] flex flex-col gap-3 shrink-0">
          <div className="order-2 lg:order-1">
            <Scoreboard
            humanScore={humanScore}
            aiScore={aiScore}
            currentPlayer={currentPlayer}
            bagCount={mode === 'pvp' ? (pvpState?.bagCount || 0) : bag.length}
            gameOver={sceneGameOver}
            winnerMessage={winnerMessage}
            mode={mode}
            p1Name={pvpState?.p1?.name}
            p2Name={pvpState?.p2?.name}
            myRole={pvpState?.myRole}
            turnRole={pvpState?.turn}
            moveHistory={mode === 'pvp' ? (pvpState?.moveHistory || []) : singleMoveHistory}
          />
          </div>
          <div className="order-1 lg:order-2">
          <Rack
            rack={humanRack}
            selectedTileId={selectedTile?.id || null}
            hasPlacedTiles={placedTiles.length > 0}
            onSelectTile={tile =>
              setSelectedTile(selectedTile?.id === tile.id ? null : tile)
            }
            onDropTileOnCell={handleCellDrop}
            onConfirmMove={handleConfirmMove}
            onRecallTiles={handleRecallTiles}
            onShuffleRack={handleShuffleRack}
            onExchangeTiles={handleExchangeTiles}
            onPassTurn={handlePassTurn}
            onGetHint={handleGetHint}
            disabled={!isMyTurn || sceneGameOver}
          />
          </div>
        </div>
      </main>

      {/* Обновление сборки на сервере: предлагаем перезагрузить страницу. */}
      <UpdateBanner
        isOpen={showUpdateBanner}
        clientVersion={CLIENT_VERSION}
        serverInfo={serverInfo}
        onReload={reloadPage}
        onOpenAbout={() => setIsAboutOpen(true)}
        onDismiss={() => setUpdateDismissed(updateSignature)}
      />

      {/* Modals & Dialogs */}
      <PvPModal
        isOpen={isPvPOpen}
        onClose={() => setIsPvPOpen(false)}
        pvpState={pvpState}
        activeRooms={activeRooms}
        serverUrl={serverUrl}
        onUpdateServerUrl={(newUrl) => {
          setServerUrl(newUrl);
          localStorage.setItem('erudit_server_url', newUrl);
          if (newUrl && newUrl !== window.location.origin) {
            window.location.href = `${newUrl}${window.location.search}`;
          }
        }}
        onCreateRoom={handleCreatePvPRoom}
        onJoinRoom={handleJoinPvPRoom}
        onSpectateRoom={handleSpectatePvPRoom}
        onSendChat={handleSendChat}
        onLeavePvP={handleLeavePvP}
        connectionError={connectionError}
      />

      <TestRunnerModal
        isOpen={isTestsOpen}
        onClose={() => setIsTestsOpen(false)}
      />

      <StatsModal
        isOpen={isStatsOpen}
        onClose={() => setIsStatsOpen(false)}
      />

      <DictionaryModal
        isOpen={isDictOpen}
        onClose={() => setIsDictOpen(false)}
      />

      <RulesModal
        isOpen={isRulesOpen}
        onClose={() => setIsRulesOpen(false)}
      />

      <AboutModal
        isOpen={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
        serverInfo={serverInfo}
        clientVersion={CLIENT_VERSION}
        clientBuildTime={CLIENT_BUILD_TIME}
        updateAvailable={updateAvailable}
        onReload={reloadPage}
      />

      {/* Toast Notifications */}
      <Toast toasts={toasts} onDismiss={id => setToasts(prev => prev.filter(t => t.id !== id))} />
    </div>
  );
}
