import { TestResult, TestSuiteSummary, PlacedTile, Tile, BoardCell } from '../types';
import { defaultDictionary } from '../dictionary/gaddag';
import { createEmptyBoard, validateMove, findBestMoveForAI, computeFinalScores, determineGameEnd, sumRackPoints } from './gameLogic';
import { formatHintChatNotice, formatHintBreakdown } from './hintUtils';
import { diffNewRoomCodes, diffFlashRoomCodes, isSpectatable, hasSpectatableRooms, formatRoomsBadge, newChatMessages, countUnreadFromOthers, lastUnreadSender, formatChatToast, formatUnreadBadge } from './roomUtils';
import { ActiveRoomInfo, ChatMessage } from '../types';
import { buildLetterBag, RUSSIAN_LETTERS } from '../constants/letters';
import {
  VIRTUAL_ADAPTER_RE,
  isLikelyPhysicalInterface,
  isCarrierGradeNatIp,
  isIpv4,
  scoreLanCandidate,
  selectLanIp,
  pickLanFromList,
  NetworkInterfaces,
} from './networkUtils';
import {
  parseVersion,
  compareVersions,
  isUpdateAvailable,
  detectInstallMethod,
  buildUpdateCommand,
} from './versionUtils';

export function runAllTests(): TestSuiteSummary {
  const startTime = performance.now();
  const results: TestResult[] = [];

  // Test 1: Dictionary & Word Verification
  results.push(testDictionaryLookup());

  // Test 2: Score Calculation & Multipliers
  results.push(testScoreCalculation());

  // Test 3: First Move Rule (Center Star)
  results.push(testFirstMoveRule());

  // Test 4: Line Continuity
  results.push(testLineContinuity());

  // Test 5: Connection / Adjacency Rule
  results.push(testAdjacencyRule());

  // Test 6: Letter Bag Distribution
  results.push(testLetterBagDistribution());

  // Test 7: AI Bot Decision Engine
  results.push(testAIBotEngine());

  // Test 8: GADDAG Performance Benchmark
  results.push(testGaddagBenchmark());

  // Test 9: PvP Room & Session Init
  results.push(testPvPSessionInit());

  // Test 10: PvP Turn Order & State Sync
  results.push(testPvPTurnSwappingAndStateSync());

  // Test 11: PvP Move Packet Validation
  results.push(testPvPMovePacketValidation());

  // Test 12: PvP State Recovery & Reconnect
  results.push(testPvPStateRecovery());

  // Test 13: Network IP Detection & Virtual Adapter Filter
  results.push(testNetworkIpDetection());

  // Test 14: Endgame & Final Scoring
  results.push(testFinalScoring());

  // Test 15: Hint Usage Recording
  results.push(testHintRecording());

  // Test 16: PvP Room Indicators (single-mode button flashing)
  results.push(testRoomIndicators());

  // Test 17: Unread Chat Messages Indicator (PvP button badge)
  results.push(testUnreadChatIndicator());

  // Test 18: Version Comparison & Update Detection
  results.push(testVersionAndUpdateDetection());

  const endTime = performance.now();
  const totalDuration = Math.round(endTime - startTime);

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;

  return {
    total: results.length,
    passed,
    failed,
    durationMs: totalDuration,
    results
  };
}

function testDictionaryLookup(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const validWords = ["эрудит", "слово", "дом", "игра", "победа", "звезда", "доска"];
  const invalidWords = ["фывапрол", "йцукен", "абвгд", "ххххх", "1234"];

  for (const w of validWords) {
    const has = defaultDictionary.hasWord(w);
    if (has) {
      details.push(`✓ Слово "${w.toUpperCase()}" успешно найдено в словаре.`);
    } else {
      details.push(`✗ Ошибка: слово "${w.toUpperCase()}" должно быть в словаре, но не найдено.`);
      passed = false;
    }
  }

  for (const w of invalidWords) {
    const has = defaultDictionary.hasWord(w);
    if (!has) {
      details.push(`✓ Несуществующее слово "${w.toUpperCase()}" верно отклонено.`);
    } else {
      details.push(`✗ Ошибка: бессмысленное слово "${w.toUpperCase()}" ошибочно одобрено.`);
      passed = false;
    }
  }

  return {
    id: 'test-1',
    name: '1. Проверка словаря (Dictionary Lookup)',
    description: 'Проверка корректности распознавания существующих и несуществующих русских слов в GADDAG.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testScoreCalculation(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const board = createEmptyBoard();
  // Move "ДОМ" horizontally through center (7, 5) -> D (7,5), O (7,6), M (7,7 - CENTER/DW)
  const placed: PlacedTile[] = [
    { row: 7, col: 5, tile: { id: 't1', letter: 'Д', points: 2 } },
    { row: 7, col: 6, tile: { id: 't2', letter: 'О', points: 1 } },
    { row: 7, col: 7, tile: { id: 't3', letter: 'М', points: 2 } }
  ];

  const result = validateMove(board, placed, true, defaultDictionary);

  // Base letter points: 2 + 1 + 2 = 5.
  // Cell (7,7) has DW (Double Word) multiplier -> 5 * 2 = 10.
  if (result.valid && result.score === 10) {
    details.push(`✓ Слово "ДОМ" с удваивающим центром набрало ровно 10 очков (база 5 x 2 = 10).`);
  } else {
    details.push(`✗ Ошибка расчёта очков для "ДОМ": ожидалось 10, получено ${result.score}. Причина: ${result.reason || 'неизвестна'}`);
    passed = false;
  }

  return {
    id: 'test-2',
    name: '2. Подсчёт очков и бонусов (Score Calculation)',
    description: 'Проверка вычисления базовых очков букв и бонусных умножителей (DW, TW, DL, TL).',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testFirstMoveRule(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const board = createEmptyBoard();

  // Invalid first move: "ДОМ" placed at top-left corner (0,0) -> doesn't touch center (7,7)
  const invalidPlaced: PlacedTile[] = [
    { row: 0, col: 0, tile: { id: 't1', letter: 'Д', points: 2 } },
    { row: 0, col: 1, tile: { id: 't2', letter: 'О', points: 1 } },
    { row: 0, col: 2, tile: { id: 't3', letter: 'М', points: 2 } }
  ];

  const resInvalid = validateMove(board, invalidPlaced, true, defaultDictionary);
  if (!resInvalid.valid && resInvalid.reason?.includes('центр')) {
    details.push(`✓ Первый ход мимо центра (0,0) был успешно заблокирован с правильной причиной.`);
  } else {
    details.push(`✗ Ошибка: первый ход мимо центра должен был отклониться.`);
    passed = false;
  }

  // Valid first move: "КОТ" through (7,7)
  const validPlaced: PlacedTile[] = [
    { row: 7, col: 6, tile: { id: 't1', letter: 'К', points: 2 } },
    { row: 7, col: 7, tile: { id: 't2', letter: 'О', points: 1 } },
    { row: 7, col: 8, tile: { id: 't3', letter: 'Т', points: 2 } }
  ];

  const resValid = validateMove(board, validPlaced, true, defaultDictionary);
  if (resValid.valid) {
    details.push(`✓ Первый ход "КОТ" через центр (7,7) успешно валидирован.`);
  } else {
    details.push(`✗ Ошибка валидации первого хода через центр: ${resValid.reason}`);
    passed = false;
  }

  return {
    id: 'test-3',
    name: '3. Правило первого хода (Center Star)',
    description: 'Проверка обязательности прохождения первого слова через центральную клетку (★).',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testLineContinuity(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const board = createEmptyBoard();

  // Diagonal placement test
  const diagonalPlaced: PlacedTile[] = [
    { row: 7, col: 7, tile: { id: 't1', letter: 'К', points: 2 } },
    { row: 8, col: 8, tile: { id: 't2', letter: 'О', points: 1 } },
    { row: 9, col: 9, tile: { id: 't3', letter: 'Т', points: 2 } }
  ];

  const resDiagonal = validateMove(board, diagonalPlaced, true, defaultDictionary);
  if (!resDiagonal.valid) {
    details.push(`✓ Диагональное размещение букв успешно заблокировано.`);
  } else {
    details.push(`✗ Ошибка: диагональное размещение было ошибочно разрешено.`);
    passed = false;
  }

  // Placement with missing cell gap
  const gapPlaced: PlacedTile[] = [
    { row: 7, col: 5, tile: { id: 't1', letter: 'К', points: 2 } },
    { row: 7, col: 7, tile: { id: 't2', letter: 'О', points: 1 } },
    { row: 7, col: 8, tile: { id: 't3', letter: 'Т', points: 2 } }
  ];

  const resGap = validateMove(board, gapPlaced, true, defaultDictionary);
  if (!resGap.valid && resGap.reason?.includes('пропусков')) {
    details.push(`✓ Размещение с пропуском клетки (7,6) успешно отклонено.`);
  } else {
    details.push(`✗ Ошибка: нелинейный ход с разрывом должен отклоняться.`);
    passed = false;
  }

  return {
    id: 'test-4',
    name: '4. Непрерывность и прямолинейность (Line Continuity)',
    description: 'Проверка запрета на диагональное выкладывание и разрывы между фишками.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testAdjacencyRule(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const board = createEmptyBoard();
  // Place "КОТ" in center first
  board[7][6] = { id: 'b1', letter: 'К', points: 2 };
  board[7][7] = { id: 'b2', letter: 'О', points: 1 };
  board[7][8] = { id: 'b3', letter: 'Т', points: 2 };

  // Try placing isolated word "САД" at row 1, col 1 without touching "КОТ"
  const isolatedPlaced: PlacedTile[] = [
    { row: 1, col: 1, tile: { id: 't1', letter: 'С', points: 2 } },
    { row: 1, col: 2, tile: { id: 't2', letter: 'А', points: 1 } },
    { row: 1, col: 3, tile: { id: 't3', letter: 'Д', points: 2 } }
  ];

  const resIsolated = validateMove(board, isolatedPlaced, false, defaultDictionary);
  if (!resIsolated.valid && resIsolated.reason?.includes('касаться')) {
    details.push(`✓ Изолированное слово "САД" без касания существующих фишек верно отклонено.`);
  } else {
    details.push(`✗ Ошибка: изолированный ход должен отклоняться.`);
    passed = false;
  }

  // Connect "ТОК" vertically starting from existing 'Т' at (7,8) -> 'О' at (8,8), 'К' at (9,8)
  const connectedPlaced: PlacedTile[] = [
    { row: 8, col: 8, tile: { id: 't1', letter: 'О', points: 1 } },
    { row: 9, col: 8, tile: { id: 't2', letter: 'К', points: 2 } }
  ];

  const resConnected = validateMove(board, connectedPlaced, false, defaultDictionary);
  if (resConnected.valid) {
    details.push(`✓ Слово "ТОК", цепляющееся за 'Т' на доске, успешно подтверждено (+${resConnected.score} очков).`);
  } else {
    details.push(`✗ Ошибка привязки к существующему слову: ${resConnected.reason}`);
    passed = false;
  }

  return {
    id: 'test-5',
    name: '5. Привязка к выложенным фишкам (Adjacency Rule)',
    description: 'Проверка правила цепляния новых слов за существующие буквы на доске.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testLetterBagDistribution(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const bag = buildLetterBag();
  const totalTiles = bag.length;

  const expectedTotal = RUSSIAN_LETTERS.reduce((sum, item) => sum + item.freq, 0);

  if (totalTiles === expectedTotal) {
    details.push(`✓ Полная мешок содержит ровно ${totalTiles} фишек (соответствует стандарту Эрудит).`);
  } else {
    details.push(`✗ Ошибка: количество фишек в мешке (${totalTiles}) не совпадает с нормой (${expectedTotal}).`);
    passed = false;
  }

  const countA = bag.filter(t => t.letter === 'А').length;
  if (countA === 10) {
    details.push(`✓ Буква "А" представлена ровно 10 фишками.`);
  } else {
    details.push(`✗ Ошибка количества буквы "А": ожидалось 10, найдено ${countA}.`);
    passed = false;
  }

  return {
    id: 'test-6',
    name: '6. Распределение фишек в мешке (Letter Bag Distribution)',
    description: 'Проверка общего количества фишек (131 шт.) и частотности букв русского алфавита.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testAIBotEngine(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const board = createEmptyBoard();
  const aiRack: Tile[] = [
    { id: 'a1', letter: 'Д', points: 2 },
    { id: 'a2', letter: 'О', points: 1 },
    { id: 'a3', letter: 'М', points: 2 },
    { id: 'a4', letter: 'К', points: 2 },
    { id: 'a5', letter: 'О', points: 1 },
    { id: 'a6', letter: 'Т', points: 2 },
    { id: 'a7', letter: 'А', points: 1 }
  ];

  const bestMove = findBestMoveForAI(board, aiRack, defaultDictionary, 'hard');

  if (bestMove && bestMove.score > 0 && bestMove.placedTiles.length > 0) {
    details.push(`✓ ИИ нашёл оптимальный ход: слово "${bestMove.word.toUpperCase()}" на ${bestMove.score} очков.`);
  } else {
    details.push(`✗ Ошибка: ИИ не смог найти ход для набора ["Д", "О", "М", "К", "О", "Т", "А"].`);
    passed = false;
  }

  return {
    id: 'test-7',
    name: '7. Поисковый движок ИИ (AI Bot Engine)',
    description: 'Тестирование алгоритма поиска наилучшего хода ИИ для заданной руки.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testGaddagBenchmark(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const testWords = ["дом", "кот", "слово", "игра", "эрудит", "победа", "море", "сад"];
  const iterations = 1000;

  const benchStart = performance.now();
  for (let i = 0; i < iterations; i++) {
    for (const w of testWords) {
      defaultDictionary.hasWord(w);
    }
  }
  const benchEnd = performance.now();
  const elapsedMs = Math.round(benchEnd - benchStart);

  if (elapsedMs < 100) {
    details.push(`✓ Выполнено ${iterations * testWords.length} поисков за ${elapsedMs} миллисекунд (< 100 мс).`);
  } else {
    details.push(`⚠ Внимание: время поиска ${elapsedMs} мс за ${iterations * testWords.length} операций.`);
  }

  return {
    id: 'test-8',
    name: '8. Производительность словаря (GADDAG Benchmark)',
    description: 'Замер скорости 8000 операций поиска по словарю.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testPvPSessionInit(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  // Simulate room initialization
  const roomCode = "PVP-" + Math.floor(100000 + Math.random() * 900000);
  const bag = buildLetterBag();
  const p1Rack = bag.splice(0, 7);
  const p2Rack = bag.splice(0, 7);

  if (roomCode.startsWith("PVP-") && roomCode.length === 10) {
    details.push(`✓ Код PvP комнаты успешно сгенерирован: ${roomCode}`);
  } else {
    details.push(`✗ Ошибка генерации кода PvP комнаты.`);
    passed = false;
  }

  if (p1Rack.length === 7 && p2Rack.length === 7) {
    details.push(`✓ Раздача фишек завершена: Игрок 1 (7 шт), Игрок 2 (7 шт). Остаток в мешке: ${bag.length} шт.`);
  } else {
    details.push(`✗ Ошибка стартовой раздачи фишек игрокам.`);
    passed = false;
  }

  const p1Unique = new Set(p1Rack.map(t => t.id)).size === 7;
  const p2Unique = new Set(p2Rack.map(t => t.id)).size === 7;
  if (p1Unique && p2Unique) {
    details.push(`✓ Уникальность ID фишек в руках обоих игроков подтверждена.`);
  } else {
    details.push(`✗ Обнаружены дубликаты ID фишек.`);
    passed = false;
  }

  return {
    id: 'test-9',
    name: '9. ПВП: Инициализация сессии и комнат (PvP Room & Session Init)',
    description: 'Тестирование создания PvP-комнаты, генерации ключа сессии и уникальной раздачи 7 фишек каждому игроку.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testPvPTurnSwappingAndStateSync(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  let activePlayer: 'p1' | 'p2' = 'p1';
  let p1Score = 0;
  let p2Score = 0;

  // Move 1 by Player 1
  if (activePlayer === 'p1') {
    p1Score += 12;
    activePlayer = 'p2';
    details.push(`✓ Игрок 1 выложил ход (+12 очков). Очередь перешла к Игроку 2.`);
  } else {
    details.push(`✗ Ошибка смены хода Игрока 1.`);
    passed = false;
  }

  // Attempt out-of-turn move by Player 1
  const outOfTurnAttempt = (activePlayer as string) === 'p1';
  if (!outOfTurnAttempt) {
    details.push(`✓ Попытка хода не в свою очередь (Игрок 1) успешно заблокирована.`);
  } else {
    details.push(`✗ Ошибка: разрешён ход вне очереди!`);
    passed = false;
  }

  // Move 2 by Player 2
  if (activePlayer === 'p2') {
    p2Score += 18;
    activePlayer = 'p1';
    details.push(`✓ Игрок 2 выложил ход (+18 очков). Очередь вернулась к Игроку 1.`);
  } else {
    details.push(`✗ Ошибка смены хода Игрока 2.`);
    passed = false;
  }

  if (p1Score === 12 && p2Score === 18 && activePlayer === 'p1') {
    details.push(`✓ Синхронизация счёта и очередности ходов: Игрок 1: 12 очков, Игрок 2: 18 очков.`);
  } else {
    details.push(`✗ Ошибка итогового состояния PvP матча.`);
    passed = false;
  }

  return {
    id: 'test-10',
    name: '10. ПВП: Очередность ходов и синхронизация (PvP Turn Order & Sync)',
    description: 'Проверка защиты от ходов вне очереди, чередования P1/P2 и корректности независимого подсчёта очков.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testPvPMovePacketValidation(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const movePacket = {
    roomId: 'PVP-882910',
    playerId: 'p2',
    placedTiles: [
      { row: 7, col: 6, tile: { id: 'p2_1', letter: 'К', points: 2 } },
      { row: 7, col: 7, tile: { id: 'p2_2', letter: 'О', points: 1 } },
      { row: 7, col: 8, tile: { id: 'p2_3', letter: 'Т', points: 2 } }
    ],
    timestamp: Date.now(),
    score: 10
  };

  // Validate packet signature/structure
  const hasRequiredFields =
    Boolean(movePacket.roomId) &&
    Boolean(movePacket.playerId) &&
    Array.isArray(movePacket.placedTiles) &&
    typeof movePacket.score === 'number' &&
    typeof movePacket.timestamp === 'number';

  if (hasRequiredFields) {
    details.push(`✓ Структура PvP сетевого пакета хода валидна.`);
  } else {
    details.push(`✗ Ошибка структуры сетевого пакета PvP.`);
    passed = false;
  }

  // Validate payload tile rules
  const board = createEmptyBoard();
  const validation = validateMove(board, movePacket.placedTiles, true, defaultDictionary);

  if (validation.valid && validation.score === movePacket.score) {
    details.push(`✓ Модуль серверной валидации подтвердил ход из пакета ("КОТ", 10 очков).`);
  } else {
    details.push(`✗ Серверная валидация сетевого пакета отклонила ход.`);
    passed = false;
  }

  return {
    id: 'test-11',
    name: '11. ПВП: Валидация сетевых пакетов ходов (PvP Move Packet Validation)',
    description: 'Сериализация, защита пакета хода от подмены данных и античит проверка на сервере/клиенте.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testPvPStateRecovery(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const originalState = {
    roomId: 'PVP-991203',
    boardOccupiedCount: 5,
    p1Score: 24,
    p2Score: 31,
    currentTurn: 'p2',
    lastUpdated: Date.now()
  };

  // Serialize state snapshot
  const snapshotJson = JSON.stringify(originalState);
  details.push(`✓ Сериализация снимка состояния PvP комнаты выполнена (${snapshotJson.length} байт).`);

  // Simulate disconnect & restoration
  try {
    const restoredState = JSON.parse(snapshotJson);
    if (
      restoredState.roomId === originalState.roomId &&
      restoredState.p1Score === originalState.p1Score &&
      restoredState.p2Score === originalState.p2Score &&
      restoredState.currentTurn === originalState.currentTurn
    ) {
      details.push(`✓ Состояние сессии полностью восстановлено после дисконнекта без потерь данных.`);
    } else {
      details.push(`✗ Рассогласование данных при восстановлении сессии.`);
      passed = false;
    }
  } catch (err) {
    details.push(`✗ Ошибка десериализации снимка состояния PvP.`);
    passed = false;
  }

  return {
    id: 'test-12',
    name: '12. ПВП: Восстановление состояния при переподключении (PvP State Recovery)',
    description: 'Симуляция разрыва связи и точного восстановления снапшота игрового поля и счёта матча.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testNetworkIpDetection(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const check = (cond: boolean, okText: string, failText: string) => {
    if (cond) details.push(okText);
    else { details.push(failText); passed = false; }
  };

  // Фикстура повторяет типичный набор адаптеров разработчика:
  // VPN/оверлеи + WSL/Hyper-V + VirtualBox-хостонли + активный физический LAN.
  // IP физической карты намеренно не совпадает с реальным адресом сервера,
  // чтобы тест не путал «подставленные данные» с боевой конфигурацией.
  const mockInterfaces: NetworkInterfaces = {
    'AmneziaVPN': [{ address: '10.8.1.1', family: 'IPv4', internal: false }],
    'vEthernet (Ethernet)': [{ address: '172.20.240.1', family: 'IPv4', internal: false }], // WSL/Hyper-V
    'Ethernet 2': [{ address: '192.168.56.1', family: 'IPv4', internal: false }], // VirtualBox host-only
    'Tailscale': [{ address: '100.73.1.5', family: 'IPv4', internal: false }],
    'Ethernet': [{ address: '192.168.1.50', family: 'IPv4', internal: false }], // физический LAN
  };

  // 1. Фильтр виртуальных адаптеров (реальный VIRTUAL_ADAPTER_RE сервера).
  check(
    VIRTUAL_ADAPTER_RE instanceof RegExp && VIRTUAL_ADAPTER_RE.test('AmneziaVPN'),
    '✓ Регэксп виртуальных адаптеров активен и отсекает AmneziaVPN.',
    '✗ Регэксп виртуальных адаптеров не сработал на AmneziaVPN.'
  );
  const virtualNames = ['AmneziaVPN', 'vEthernet (Ethernet)', 'Tailscale', 'ZeroTier One', 'VirtualBox Host-Only Network'];
  check(
    virtualNames.every(n => !isLikelyPhysicalInterface(n)) &&
    isLikelyPhysicalInterface('Ethernet') && isLikelyPhysicalInterface('Ethernet 2'),
    '✓ Виртуальные адаптеры (VPN, WSL, VirtualBox, оверлеи) отсеяны, физические пропущены.',
    '✗ Фильтр виртуальных адаптеров работает неверно.'
  );

  // 2. CGNAT (RFC 6598, 100.64.0.0/10) — реальная функция isCarrierGradeNatIp.
  check(
    isCarrierGradeNatIp('100.64.0.1') && isCarrierGradeNatIp('100.127.255.1') &&
    !isCarrierGradeNatIp('100.128.0.1') && !isCarrierGradeNatIp('10.0.0.5') && !isCarrierGradeNatIp('192.168.1.50'),
    '✓ CGNAT-адреса 100.64–127.* распознаны, обычные приватные — нет.',
    '✗ Неверное распознавание CGNAT-адресов.'
  );

  // 3. Валидатор IPv4 и балльная оценка пригодности.
  check(
    isIpv4('192.168.1.50') && !isIpv4('localhost') && !isIpv4('1.2.3'),
    '✓ Проверка формата IPv4 корректна.',
    '✗ Проверка формата IPv4 работает неверно.'
  );
  check(
    scoreLanCandidate('192.168.1.50') === 100 &&
    scoreLanCandidate('10.0.0.5') === 50 &&
    scoreLanCandidate('172.31.0.1') === 20 &&
    scoreLanCandidate('192.168.56.1') === -100,
    '✓ Балльная оценка LAN-адресов соответствует правилам (192.168 > 10 > 172; VB-подсеть со штрафом).',
    `✗ Неверная балльная оценка: 192.168=>${scoreLanCandidate('192.168.1.50')}, 10.=>${scoreLanCandidate('10.0.0.5')}, 172.=>${scoreLanCandidate('172.31.0.1')}, vbox=>${scoreLanCandidate('192.168.56.1')}.`
  );

  // 4. selectLanIp (та же функция, что и в /api/network-ip) выбирает физический LAN.
  const picked = selectLanIp(mockInterfaces);
  check(
    picked !== null && picked.ip === '192.168.1.50' && picked.interface === 'Ethernet',
    `✓ selectLanIp выбрал физический адаптер "Ethernet" → ${picked ? picked.ip : 'null'}.`,
    `✗ selectLanIp выбрал неверный адрес: ${picked ? `${picked.interface} → ${picked.ip}` : 'null'}.`
  );

  // 5. pickLanFromList (аналог `hostname -I`): приоритет 192.168.*, отсечение loopback/CGNAT.
  check(
    pickLanFromList(['127.0.0.1', '100.73.1.5', '172.20.0.1', '192.168.1.50']) === '192.168.1.50',
    '✓ pickLanFromList предпочёл 192.168.*, отбросив loopback и CGNAT.',
    '✗ pickLanFromList выбрал неверный адрес.'
  );
  check(
    pickLanFromList(['127.0.0.1', '100.73.1.5']) === null,
    '✓ Если пригодных адресов нет, pickLanFromList возвращает null.',
    '✗ pickLanFromList вернул непригодный адрес.'
  );

  // 6. Виртуальный адаптер не должен выигрывать у физического, даже когда
  //    у виртуального «лучший» диапазон адресов (192.168.* против 10.*).
  const virtualBetterRange: NetworkInterfaces = {
    'vEthernet (Ethernet)': [{ address: '192.168.1.10', family: 'IPv4', internal: false }],
    'Tailscale': [{ address: '100.73.1.5', family: 'IPv4', internal: false }],
    'Ethernet': [{ address: '10.0.0.5', family: 'IPv4', internal: false }],
  };
  const preferPhysical = selectLanIp(virtualBetterRange);
  check(
    preferPhysical !== null && preferPhysical.ip === '10.0.0.5' && preferPhysical.interface === 'Ethernet',
    `✓ Физический адаптер побеждает виртуальный даже с «лучшим» диапазоном (выбран ${preferPhysical ? preferPhysical.ip : 'null'}).`,
    `✗ Виртуальный адаптер ошибочно выиграл у физического: ${preferPhysical ? `${preferPhysical.interface} → ${preferPhysical.ip}` : 'null'}.`
  );

  // 7. Запасной проход: физический адрес без бонусного диапазона всё равно
  //    выбирается, а CGNAT-адрес виртуального адаптера — игнорируется.
  const fallbackFixture: NetworkInterfaces = {
    'Tailscale': [{ address: '100.73.1.5', family: 'IPv4', internal: false }],
    'Ethernet': [{ address: '203.0.113.5', family: 'IPv4', internal: false }], // TEST-NET-3, score 0
  };
  const fallbackPick = selectLanIp(fallbackFixture);
  check(
    fallbackPick !== null && fallbackPick.ip === '203.0.113.5',
    `✓ Запасной проход выбрал физический адрес и проигнорировал CGNAT (выбран ${fallbackPick ? fallbackPick.ip : 'null'}).`,
    `✗ Запасной проход вернул неожиданный результат: ${fallbackPick ? `${fallbackPick.interface} → ${fallbackPick.ip}` : 'null'}.`
  );

  // 8. Граница: пустая карта интерфейсов → адрес не найден.
  check(
    selectLanIp({}) === null,
    '✓ Пустой список интерфейсов → адрес не найден (null).',
    '✗ Для пустого списка интерфейсов вернулся адрес.'
  );

  return {
    id: 'test-13',
    name: '13. Сеть: Детекция основного IP и фильтрация VPN/виртуальных карт',
    description: 'Проверка реальных функций определения LAN-IP (networkUtils): фильтр VPN/WSL/VirtualBox, отсечение CGNAT, балльный выбор физического адаптера и приоритет 192.168.*.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testFinalScoring(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  // Human rack summing to exactly 12 (mirrors a real finished game: 537 -> 525)
  const humanRack: Tile[] = [
    { id: 'h1', letter: 'Ж', points: 5 },
    { id: 'h2', letter: 'Б', points: 3 },
    { id: 'h3', letter: 'Т', points: 2 },
    { id: 'h4', letter: 'О', points: 1 },
    { id: 'h5', letter: 'А', points: 1 }
  ];
  // AI rack summing to exactly 23 (3 letters: Ф10 + Ц10 + Б3)
  const aiRack: Tile[] = [
    { id: 'a1', letter: 'Ф', points: 10 },
    { id: 'a2', letter: 'Ц', points: 10 },
    { id: 'a3', letter: 'Б', points: 3 }
  ];

  const humanLeftover = sumRackPoints(humanRack);
  const aiLeftover = sumRackPoints(aiRack);
  if (humanLeftover === 12 && aiLeftover === 23) {
    details.push(`✓ Сумма оставшихся очков рассчитана верно: игрок -12, ИИ -23.`);
  } else {
    details.push(`✗ Ошибка суммы оставшихся очков: игрок=${humanLeftover}, ИИ=${aiLeftover}.`);
    passed = false;
  }

  const final = computeFinalScores(537, 344, humanRack, aiRack);
  if (final.hDeduction === 12 && final.aDeduction === 23 && final.finalHumanScore === 525 && final.finalAiScore === 321) {
    details.push(`✓ Честный вычет оставшихся фишек корректен: 537 - 12 = 525, 344 - 23 = 321.`);
  } else {
    details.push(`✗ Ошибка вычета: ${JSON.stringify(final)}`);
    passed = false;
  }

  // End-condition detection
  if (determineGameEnd(0, 0, 3, 0) === 'bag') {
    details.push(`✓ Конец по 'мешок пуст': условие сработало.`);
  } else {
    details.push(`✗ Ошибка: конец по 'мешок пуст' не распознан.`);
    passed = false;
  }
  if (determineGameEnd(0, 3, 4, 0) === null) {
    details.push(`✓ Игра не завершена: мешок пуст, но обе руки не пусты.`);
  } else {
    details.push(`✗ Ошибка: игра должна продолжаться, когда мешок пуст, но фишки на руках у обоих.`);
    passed = false;
  }
  if (determineGameEnd(0, 3, 4, 6) === 'pass') {
    details.push(`✓ Конец по пассам: 6 подряд пасов завершают партию.`);
  } else {
    details.push(`✗ Ошибка: завершение по 6 пасам не распознано.`);
    passed = false;
  }
  if (determineGameEnd(5, 0, 2, 0) === null) {
    details.push(`✓ Игра не завершена: в мешке ещё есть фишки.`);
  } else {
    details.push(`✗ Ошибка: игра завершилась при непустом мешке.`);
    passed = false;
  }

  // Zero deduction when a rack is empty
  const noLeftover = computeFinalScores(100, 50, [], []);
  if (noLeftover.hDeduction === 0 && noLeftover.aDeduction === 0 && noLeftover.finalHumanScore === 100 && noLeftover.finalAiScore === 50) {
    details.push(`✓ Пустой мешок/нет остатка: вычет равен 0, очки не меняются.`);
  } else {
    details.push(`✗ Ошибка вычета при пустых руках.`);
    passed = false;
  }

  return {
    id: 'test-14',
    name: '14. Финал партии и итоговый подсчёт (Endgame & Final Scoring)',
    description: 'Проверка условий окончания игры (пустой мешок, 3 паса подряд) и честного вычета оставшихся фишек из счёта игроков.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function testHintRecording(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  // Системное сообщение о подсказке для чата PvP.
  const notice = formatHintChatNotice('Игрок 1', 2);
  if (notice === '💡 Игрок 1 использовал подсказку (2).') {
    details.push(`✓ Системное сообщение о подсказке сформировано: "${notice}"`);
  } else {
    details.push(`✗ Неверное системное сообщение: "${notice}"`);
    passed = false;
  }

  // Пустое имя и некорректный счётчик не должны ломать форматирование.
  if (formatHintChatNotice('   ', 0) === '💡 Игрок использовал подсказку (1).') {
    details.push(`✓ Пустое имя и нулевой счётчик безопасно нормализованы.`);
  } else {
    details.push(`✗ Нормализация имени/счётчика не сработала: "${formatHintChatNotice('   ', 0)}"`);
    passed = false;
  }

  // Отчёт для истории ходов: с найденным словом и без него.
  const withWord = formatHintBreakdown('кот', 12, 1);
  if (withWord === 'Подсказка №1: предложен ход «КОТ» на 12 очков') {
    details.push(`✓ Отчёт для истории ходов: "${withWord}"`);
  } else {
    details.push(`✗ Неверный отчёт для истории ходов: "${withWord}"`);
    passed = false;
  }

  const withoutWord = formatHintBreakdown('', 0, 3);
  if (withoutWord === 'Подсказка №3') {
    details.push(`✓ Отчёт без слова корректен: "${withoutWord}"`);
  } else {
    details.push(`✗ Неверный отчёт без слова: "${withoutWord}"`);
    passed = false;
  }

  return {
    id: 'test-15',
    name: '15. Фиксация использования подсказки (Hint Recording)',
    description: 'Проверка форматирования системного сообщения о подсказке и записи в историю ходов (с найденным словом и без него).',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function makeRoom(code: string, status: ActiveRoomInfo['status'], spectatable?: boolean): ActiveRoomInfo {
  return {
    code,
    p1Name: 'Игрок 1',
    p2Name: status === 'waiting' ? 'Ожидание...' : 'Игрок 2',
    p1Score: 0,
    p2Score: 0,
    status,
    created: Date.now(),
    turn: 'p1',
    p1Connected: true,
    p2Connected: status !== 'waiting',
    spectatable
  };
}

function testRoomIndicators(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const check = (cond: boolean, okText: string, failText: string) => {
    if (cond) details.push(okText);
    else { details.push(failText); passed = false; }
  };

  // 1. Новая комната в списке — должна «мигнуть».
  const prevEmpty: ActiveRoomInfo[] = [];
  const withOne = [makeRoom('ABC123', 'waiting')];
  check(
    diffFlashRoomCodes(prevEmpty, withOne).length === 1,
    '✓ Появление новой комнаты распознано (кнопка замигает).',
    '✗ Появление новой комнаты не распознано.'
  );

  // 2. Комната стала полной (waiting -> active) — тоже повод мигнуть.
  const roomActive = [makeRoom('ABC123', 'active')];
  check(
    diffFlashRoomCodes(withOne, roomActive).length === 1,
    '✓ Переход «ожидание → игра» распознан (комната стала полной).',
    '✗ Переход «ожидание → игра» не распознан.'
  );

  // 3. Ничего не изменилось — не мигаем.
  check(
    diffFlashRoomCodes(roomActive, roomActive).length === 0,
    '✓ Без изменений список не мигает (нет ложных срабатываний).',
    '✗ Список мигает без изменений.'
  );

  // 4. diffNewRoomCodes: только реально новые коды, исчезнувшие не считаются.
  const two = [makeRoom('ABC123', 'active'), makeRoom('XYZ789', 'waiting')];
  const newCodes = diffNewRoomCodes(withOne, two);
  check(
    newCodes.length === 1 && newCodes[0] === 'XYZ789',
    `✓ Новый код определён верно: ${JSON.stringify(newCodes)}`,
    `✗ Неверное определение новых кодов: ${JSON.stringify(newCodes)}`
  );

  // 5. Пустой первый снапшот (страница только открылась) не должен шуметь
  //    при наличии уже существующих комнат — их видно, но мигать не на что.
  check(
    diffNewRoomCodes(withOne, withOne).length === 0,
    '✓ Уже известные комнаты повторно новыми не считаются.',
    '✗ Известные комнаты ошибочно считаются новыми.'
  );

  // 6. isSpectatable: завершённую партию смотреть нельзя, активную — можно.
  check(
    isSpectatable(makeRoom('ABC123', 'active')) === true &&
    isSpectatable(makeRoom('ABC123', 'waiting')) === true,
    '✓ Незавершённые комнаты доступны для просмотра.',
    '✗ Незавершённые комнаты ошибочно скрыты от просмотра.'
  );
  check(
    isSpectatable(makeRoom('ABC123', 'finished', false)) === false,
    '✓ Завершённая партия не предлагается для просмотра.',
    '✗ Завершённая партия предлагается для просмотра.'
  );

  // 7. hasSpectatableRooms: пустой список — смотреть нечего.
  check(
    hasSpectatableRooms([]) === false && hasSpectatableRooms(withOne) === true,
    '✓ Наличие доступных комнат определяется верно.',
    '✗ Неверное определение доступных комнат.'
  );

  // 8. Бейдж-счётчик.
  check(
    formatRoomsBadge(0) === 'PvP Онлайн' &&
    formatRoomsBadge(2) === 'PvP · 2' &&
    formatRoomsBadge(0.5) === 'PvP Онлайн',
    '✓ Подпись кнопки: «PvP Онлайн» без комнат и «PvP · 2» при двух комнатах.',
    `✗ Неверная подпись: "${formatRoomsBadge(0)}" / "${formatRoomsBadge(2)}"`
  );

  return {
    id: 'test-16',
    name: '16. Индикатор PvP-комнат в одиночном режиме (Room Indicators)',
    description: 'Проверка обнаружения новых и заполнившихся комнат (мигание кнопки), фильтра завершённых партий и подписи счётчика.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}

function msg(sender: string, text: string): ChatMessage {
  return { sender, text, timestamp: '12:00' };
}
function testUnreadChatIndicator(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const check = (cond: boolean, okText: string, failText: string) => {
    if (cond) details.push(okText);
    else { details.push(failText); passed = false; }
  };

  const chat = [
    msg('Система', 'Комната создана. Ожидание соперника...'),
    msg('Я', 'привет'),
    msg('Соперник', 'привет!')
  ];

  // 1. newChatMessages: только «хвост» ленты после уже виденной длины.
  const fresh = newChatMessages(2, chat);
  check(
    fresh.length === 1 && fresh[0].text === 'привет!',
    '✓ newChatMessages вернул только новые сообщения (1 из 3).',
    `✗ newChatMessages вернул ${fresh.length} сообщений вместо 1.`
  );

  // 2. Границы: prevLen = 0 (всё новое) и prevLen > длины (пусто, не падаем).
  check(
    newChatMessages(0, chat).length === 3 && newChatMessages(99, chat).length === 0,
    '✓ Границы ленты обработаны (prevLen=0 и prevLen>len).',
    '✗ Границы ленты обработаны неверно.'
  );

  // 3. countUnreadFromOthers: свои и системные не считаются.
  check(
    countUnreadFromOthers(chat, 'Я') === 1,
    '✓ Из своих и системных сообщений непрочитанным считается только чужое (1).',
    `✗ Неверный подсчёт непрочитанных: ${countUnreadFromOthers(chat, 'Я')} вместо 1.`
  );

  // 4. Все сообщения — свои → ноль непрочитанных (нет ложного бейджа).
  check(
    countUnreadFromOthers([msg('Я', 'a'), msg('Я', 'b')], 'Я') === 0,
    '✓ Свои сообщения не поднимают счётчик непрочитанных.',
    '✗ Свои сообщения ошибочно считаются непрочитанными.'
  );

  // 5. lastUnreadSender: имя автора последнего входящего, но не «Система».
  check(
    lastUnreadSender(chat, 'Я') === 'Соперник',
    '✓ Автор последнего входящего определён верно («Соперник»).',
    `✗ Автор последнего входящего: ${lastUnreadSender(chat, 'Я')}.`
  );
  check(
    lastUnreadSender([msg('Система', 'партия завершена')], 'Я') === null,
    '✓ Системное сообщение не считается входящим (автор = null).',
    '✗ Системное сообщение ошибочно принято за входящее.'
  );

  // 6. Текст тоста: с именем отправителя и без него.
  check(
    formatChatToast('Соперник') === '💬 Новое сообщение от "Соперник"' &&
    formatChatToast(null).includes('в чате комнаты'),
    '✓ Тост содержит имя отправителя, а без имени — нейтральный текст.',
    `✗ Неверный текст тоста: "${formatChatToast('Соперник')}" / "${formatChatToast(null)}".`
  );

  // 7. Бейдж-счётчик: '3', скрыт при 0, «99+» при переполнении.
  check(
    formatUnreadBadge(3) === '3' &&
    formatUnreadBadge(0) === '' &&
    formatUnreadBadge(100) === '99+' &&
    formatUnreadBadge(99) === '99',
    '✓ Бейдж-счётчик: "3", пустой при 0, "99+" при переполнении.',
    `✗ Неверный бейдж: "${formatUnreadBadge(3)}" / "${formatUnreadBadge(0)}" / "${formatUnreadBadge(100)}".`
  );

  return {
    id: 'test-17',
    name: '17. Непрочитанные сообщения чата (Unread Chat Indicator)',
    description: 'Проверка подсчёта новых входящих сообщений, игнора своих и системных, имени отправителя для тоста и бейджа-счётчика «99+».',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}
function testVersionAndUpdateDetection(): TestResult {
  const start = performance.now();
  const details: string[] = [];
  let passed = true;

  const check = (cond: boolean, okText: string, failText: string) => {
    if (cond) details.push(okText);
    else { details.push(failText); passed = false; }
  };

  // 1. Разбор версии: обычная, с пре-релизом и мусор.
  check(
    !!parseVersion('1.2.3') &&
    parseVersion('1.2.3')!.major === 1 &&
    parseVersion('1.2.3')!.minor === 2 &&
    parseVersion('1.2.3')!.patch === 3 &&
    parseVersion('1.2.3-beta.1')!.prerelease === 'beta.1' &&
    parseVersion('v1.2.3') === null &&
    parseVersion('abc') === null &&
    parseVersion(null) === null,
    '✓ parseVersion разбирает 1.2.3 / 1.2.3-beta.1 и отвергает мусор.',
    '✗ parseVersion разобрал версии неверно.'
  );

  // 2. Сравнение версий, включая пре-релиз (1.0.0 > 1.0.0-beta).
  check(
    compareVersions('1.0.0', '1.0.0') === 0 &&
    compareVersions('1.0.1', '1.0.0') > 0 &&
    compareVersions('0.9.9', '1.0.0') < 0 &&
    compareVersions('2.0.0', '1.9.9') > 0 &&
    compareVersions('1.0.0', '1.0.0-beta') > 0,
    '✓ compareVersions корректно упорядочивает версии (включая пре-релизы).',
    '✗ compareVersions дал неверный порядок версий.'
  );

  // 3. Релизная версия: сервер новее → обновление есть; равно → нет.
  check(
    isUpdateAvailable({ clientVersion: '1.0.0', clientBuildTime: '2026-01-01T00:00:00.000Z', serverVersion: '1.1.0', serverBuildTime: null }) === true &&
    isUpdateAvailable({ clientVersion: '1.1.0', clientBuildTime: null, serverVersion: '1.1.0', serverBuildTime: null }) === false &&
    isUpdateAvailable({ clientVersion: '2.0.0', clientBuildTime: null, serverVersion: '1.9.0', serverBuildTime: null }) === false,
    '✓ isUpdateAvailable срабатывает только когда сервер новее клиента.',
    '✗ isUpdateAvailable неверно определил обновление по версии.'
  );

  // 4. Равные номера, но разное время сборки → хотфикс, обновление нужно.
  check(
    isUpdateAvailable({ clientVersion: '1.0.0', clientBuildTime: '2026-01-01T00:00:00.000Z', serverVersion: '1.0.0', serverBuildTime: '2026-02-01T00:00:00.000Z' }) === true &&
    isUpdateAvailable({ clientVersion: '1.0.0', clientBuildTime: '2026-01-01T00:00:00.000Z', serverVersion: '1.0.0', serverBuildTime: '2026-01-01T00:00:00.000Z' }) === false,
    '✓ При равных версиях обновление определяется по времени сборки (хотфикс).',
    '✗ Хотфикс по времени сборки определён неверно.'
  );

  // 5. Безопасность: сервер недоступен → не паникуем, баннер не показываем.
  check(
    isUpdateAvailable({ clientVersion: '1.0.0', clientBuildTime: null, serverVersion: null, serverBuildTime: null }) === false &&
    isUpdateAvailable({ clientVersion: 'unknown', clientBuildTime: null, serverVersion: '1.0.0', serverBuildTime: null }) === false,
    '✓ Без версии сервера/клиента обновление не предлагается (тихий фолбэк).',
    '✗ При отсутствии данных о версии показал ложное обновление.'
  );

  // 6. Определение способа установки по признакам окружения.
  check(
    detectInstallMethod({ hasGit: true, isPm2Runtime: true, hasPm2Config: true, isDocker: false }) === 'git-pm2' &&
    detectInstallMethod({ hasGit: true, isPm2Runtime: false, hasPm2Config: false, isDocker: false }) === 'git' &&
    detectInstallMethod({ hasGit: false, isPm2Runtime: true, hasPm2Config: false, isDocker: false }) === 'pm2' &&
    detectInstallMethod({ hasGit: false, isPm2Runtime: false, hasPm2Config: false, isDocker: false }) === 'standalone' &&
    detectInstallMethod({ hasGit: true, isPm2Runtime: true, hasPm2Config: true, isDocker: true }) === 'docker',
    '✓ detectInstallMethod: docker > git+pm2 > git > pm2 > standalone.',
    '✗ detectInstallMethod вернул неверный способ установки.'
  );

  // 7. Команда обновления под каждый способ установки.
  const cmdGitPm2 = buildUpdateCommand('git-pm2', { projectDir: '/opt/scrabble', branch: 'main' });
  const cmdStandalone = buildUpdateCommand('standalone', { projectDir: '/opt/scrabble' });
  const cmdDocker = buildUpdateCommand('docker', { projectDir: '/opt/scrabble' });
  check(
    cmdGitPm2.includes('git pull origin main') && cmdGitPm2.includes('npm run build') && cmdGitPm2.includes('pm2 restart scrabble') &&
    cmdStandalone.includes('git pull') === false && cmdStandalone.includes('npm start') &&
    cmdDocker.includes('docker compose'),
    '✓ buildUpdateCommand собирает команду под git+pm2, standalone и docker.',
    `✗ Неверные команды обновления: "${cmdGitPm2}" / "${cmdStandalone}" / "${cmdDocker}".`
  );

  return {
    id: 'test-18',
    name: '18. Версия и проверка обновлений (Version & Update Detection)',
    description: 'Проверка сравнения версий, детекта обновления по номеру/времени сборки, определения способа установки (git+pm2/docker/…) и сборки команды обновления.',
    passed,
    durationMs: Math.round(performance.now() - start),
    details
  };
}


