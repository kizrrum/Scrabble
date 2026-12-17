import { BoardCell, BoardTile, PlacedTile, Tile, MoveResult, BestMove } from '../types';
import { BOARD_SIZE, getBonusType } from '../constants/board';
import { getLetterPoints, RUSSIAN_LETTERS } from '../constants/letters';
import { Gaddag } from '../dictionary/gaddag';

export function createEmptyBoard(): BoardCell[][] {
  return Array(BOARD_SIZE)
    .fill(null)
    .map(() => Array(BOARD_SIZE).fill(null));
}

export function isBoardEmpty(board: BoardCell[][]): boolean {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] !== null) return false;
    }
  }
  return true;
}

export function sumRackPoints(rack: Tile[]): number {
  return rack.reduce((sum, t) => sum + t.points, 0);
}

export interface FinalScore {
  hDeduction: number;
  aDeduction: number;
  finalHumanScore: number;
  finalAiScore: number;
}

export function computeFinalScores(
  humanScore: number,
  aiScore: number,
  humanRack: Tile[],
  aiRack: Tile[]
): FinalScore {
  const hDeduction = sumRackPoints(humanRack);
  const aDeduction = sumRackPoints(aiRack);
  return {
    hDeduction,
    aDeduction,
    finalHumanScore: humanScore - hDeduction,
    finalAiScore: aiScore - aDeduction,
  };
}

export type EndReason = 'bag' | 'pass' | null;

export function determineGameEnd(
  bagLength: number,
  humanRackLength: number,
  aiRackLength: number,
  passCount: number
): EndReason {
  const bagEmptyEnd = bagLength === 0 && (humanRackLength === 0 || aiRackLength === 0);
  if (bagEmptyEnd) return 'bag';
  if (passCount >= 6) return 'pass';
  return null;
}

export function getWordAt(
  board: BoardCell[][],
  row: number,
  col: number,
  direction: 'h' | 'v'
): { word: string; cells: { row: number; col: number; tile: BoardTile }[] } {
  const cells: { row: number; col: number; tile: BoardTile }[] = [];

  if (direction === 'h') {
    let c = col;
    while (c >= 0 && board[row][c] !== null) c--;
    c++;
    while (c < BOARD_SIZE && board[row][c] !== null) {
      cells.push({ row, col: c, tile: board[row][c]! });
      c++;
    }
  } else {
    let r = row;
    while (r >= 0 && board[r][col] !== null) r--;
    r++;
    while (r < BOARD_SIZE && board[r][col] !== null) {
      cells.push({ row: r, col, tile: board[r][col]! });
      r++;
    }
  }

  const word = cells.map(c => c.tile.letter).join('');
  return { word, cells };
}

export function validateMove(
  board: BoardCell[][],
  placedTiles: PlacedTile[],
  isFirstMove: boolean,
  dictionary: Gaddag
): MoveResult {
  if (placedTiles.length === 0) {
    return { valid: false, score: 0, wordsFormed: [], reason: 'Нет выложенных фишек' };
  }

  const rows = placedTiles.map(p => p.row);
  const cols = placedTiles.map(p => p.col);

  const isHorizontal = rows.every(r => r === rows[0]);
  const isVertical = cols.every(c => c === cols[0]);

  if (!isHorizontal && !isVertical) {
    return {
      valid: false,
      score: 0,
      wordsFormed: [],
      reason: 'Все фишки за один ход должны быть выложены строго в одну прямую линию (по горизонтали или по вертикали). Выкладывать фишки "уголком" или по диагонали запрещено!'
    };
  }

  const minRow = Math.min(...rows);
  const maxRow = Math.max(...rows);
  const minCol = Math.min(...cols);
  const maxCol = Math.max(...cols);

  // Check continuity on the board (no empty gaps inside the placed range)
  if (isHorizontal) {
    const row = rows[0];
    for (let c = minCol; c <= maxCol; c++) {
      const hasPlaced = placedTiles.some(p => p.col === c);
      const hasExisting = board[row][c] !== null;
      if (!hasPlaced && !hasExisting) {
        return {
          valid: false,
          score: 0,
          wordsFormed: [],
          reason: 'В выложенной линии не должно быть пропусков (пустых клеток)'
        };
      }
    }
  } else {
    const col = cols[0];
    for (let r = minRow; r <= maxRow; r++) {
      const hasPlaced = placedTiles.some(p => p.row === r);
      const hasExisting = board[r][col] !== null;
      if (!hasPlaced && !hasExisting) {
        return {
          valid: false,
          score: 0,
          wordsFormed: [],
          reason: 'В выложенной линии не должно быть пропусков (пустых клеток)'
        };
      }
    }
  }

  // Connectivity requirement
  if (isFirstMove) {
    const coversCenter = placedTiles.some(p => p.row === 7 && p.col === 7);
    if (!coversCenter) {
      return {
        valid: false,
        score: 0,
        wordsFormed: [],
        reason: 'Первый ход в игре должен проходить через центральную клетку поля (★)'
      };
    }
  } else {
    let connects = false;

    // 1) Direct orthogonal adjacency to an existing tile on board
    for (const p of placedTiles) {
      const neighbors = [
        [p.row - 1, p.col],
        [p.row + 1, p.col],
        [p.row, p.col - 1],
        [p.row, p.col + 1]
      ];
      for (const [r, c] of neighbors) {
        if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
          if (board[r][c] !== null && !placedTiles.some(pt => pt.row === r && pt.col === c)) {
            connects = true;
            break;
          }
        }
      }
      if (connects) break;
    }

    // 2) Overlap/bridge with existing tiles inside or adjacent to the placed line
    if (!connects && isHorizontal) {
      const row = rows[0];
      for (let c = minCol; c <= maxCol; c++) {
        if (board[row][c] !== null) { connects = true; break; }
      }
      if (minCol > 0 && board[row][minCol - 1] !== null) connects = true;
      if (maxCol < BOARD_SIZE - 1 && board[row][maxCol + 1] !== null) connects = true;
    } else if (!connects && isVertical) {
      const col = cols[0];
      for (let r = minRow; r <= maxRow; r++) {
        if (board[r][col] !== null) { connects = true; break; }
      }
      if (minRow > 0 && board[minRow - 1][col] !== null) connects = true;
      if (maxRow < BOARD_SIZE - 1 && board[maxRow + 1][col] !== null) connects = true;
    }

    if (!connects) {
      return {
        valid: false,
        score: 0,
        wordsFormed: [],
        reason: 'Новые фишки должны соприкасаться с уже имеющимися на доске буквами'
      };
    }
  }

  // Temporary board to calculate score and check words
  const tempBoard: BoardCell[][] = board.map(r => [...r]);
  for (const p of placedTiles) {
    tempBoard[p.row][p.col] = {
      id: p.tile.id,
      letter: p.tile.letter,
      points: p.tile.points,
      isNew: true
    };
  }

  const formedWords = new Set<string>();

  if (placedTiles.length === 1) {
    const p = placedTiles[0];
    const hWordObj = getWordAt(tempBoard, p.row, p.col, 'h');
    if (hWordObj.word.length >= 2) formedWords.add(hWordObj.word.toUpperCase());

    const vWordObj = getWordAt(tempBoard, p.row, p.col, 'v');
    if (vWordObj.word.length >= 2) formedWords.add(vWordObj.word.toUpperCase());
  } else if (isHorizontal) {
    const p = placedTiles[0];
    const mainWordObj = getWordAt(tempBoard, p.row, p.col, 'h');
    if (mainWordObj.word.length >= 2) formedWords.add(mainWordObj.word.toUpperCase());

    for (const pt of placedTiles) {
      const crossWordObj = getWordAt(tempBoard, pt.row, pt.col, 'v');
      if (crossWordObj.word.length >= 2) formedWords.add(crossWordObj.word.toUpperCase());
    }
  } else {
    const p = placedTiles[0];
    const mainWordObj = getWordAt(tempBoard, p.row, p.col, 'v');
    if (mainWordObj.word.length >= 2) formedWords.add(mainWordObj.word.toUpperCase());

    for (const pt of placedTiles) {
      const crossWordObj = getWordAt(tempBoard, pt.row, pt.col, 'h');
      if (crossWordObj.word.length >= 2) formedWords.add(crossWordObj.word.toUpperCase());
    }
  }

  if (formedWords.size === 0) {
    return { valid: false, score: 0, wordsFormed: [], reason: 'Слово должно состоять минимум из 2 букв' };
  }

  // Validate all formed words in dictionary
  const invalidWords: string[] = [];
  for (const w of formedWords) {
    if (!dictionary.hasWord(w)) {
      invalidWords.push(w);
    }
  }

  if (invalidWords.length > 0) {
    return {
      valid: false,
      score: 0,
      wordsFormed: Array.from(formedWords),
      reason: `Слово не найдено в словаре: ${invalidWords.join(', ')}`
    };
  }

  // Calculate total score with bonuses and detailed breakdown
  let scoreSum = 0;
  const breakdownDetails: string[] = [];

  const evaluateAndRecord = (cells: { row: number; col: number; tile: BoardTile }[]) => {
    const res = calculateWordScoreDetailed(cells, placedTiles);
    scoreSum += res.score;
    breakdownDetails.push(res.detail);
  };

  if (placedTiles.length === 1) {
    const p = placedTiles[0];
    const hWordObj = getWordAt(tempBoard, p.row, p.col, 'h');
    if (hWordObj.word.length >= 2) evaluateAndRecord(hWordObj.cells);

    const vWordObj = getWordAt(tempBoard, p.row, p.col, 'v');
    if (vWordObj.word.length >= 2) evaluateAndRecord(vWordObj.cells);
  } else if (isHorizontal) {
    const p = placedTiles[0];
    const mainWordObj = getWordAt(tempBoard, p.row, p.col, 'h');
    if (mainWordObj.word.length >= 2) evaluateAndRecord(mainWordObj.cells);

    for (const pt of placedTiles) {
      const crossWordObj = getWordAt(tempBoard, pt.row, pt.col, 'v');
      if (crossWordObj.word.length >= 2) evaluateAndRecord(crossWordObj.cells);
    }
  } else {
    const p = placedTiles[0];
    const mainWordObj = getWordAt(tempBoard, p.row, p.col, 'v');
    if (mainWordObj.word.length >= 2) evaluateAndRecord(mainWordObj.cells);

    for (const pt of placedTiles) {
      const crossWordObj = getWordAt(tempBoard, pt.row, pt.col, 'h');
      if (crossWordObj.word.length >= 2) evaluateAndRecord(crossWordObj.cells);
    }
  }

  // Bingo bonus if player used all 7 tiles in one turn
  if (placedTiles.length === 7) {
    scoreSum += 50;
    breakdownDetails.push('Бонус за использование всех 7 фишек: +50');
  }

  return {
    valid: true,
    score: scoreSum,
    wordsFormed: Array.from(formedWords),
    breakdownDetails
  };
}

function calculateWordScoreDetailed(
  cells: { row: number; col: number; tile: BoardTile }[],
  newlyPlaced: PlacedTile[]
): { score: number; detail: string } {
  let rawSum = 0;
  let wordMultiplier = 1;
  const letterParts: string[] = [];
  const wordBonusNames: string[] = [];

  const wordStr = cells.map(c => c.tile.letter).join('');

  for (const { row, col, tile } of cells) {
    const isNew = newlyPlaced.some(p => p.row === row && p.col === col);
    let lScore = tile.points;
    let lBonusStr = '';

    if (isNew) {
      const bonus = getBonusType(row, col);
      if (bonus === 'DL') {
        lScore *= 2;
        lBonusStr = ' [2Б x2]';
      } else if (bonus === 'TL') {
        lScore *= 3;
        lBonusStr = ' [3Б x3]';
      } else if (bonus === 'DW' || bonus === 'CENTER') {
        wordMultiplier *= 2;
        wordBonusNames.push(bonus === 'CENTER' ? '★Старт x2' : '2Ш x2');
      } else if (bonus === 'TW') {
        wordMultiplier *= 3;
        wordBonusNames.push('3Ш x3');
      }
    }

    rawSum += lScore;
    letterParts.push(`${tile.letter}(${tile.points}${lBonusStr})`);
  }

  const finalScore = rawSum * wordMultiplier;
  let detailStr = `${wordStr}: ${letterParts.join(' + ')} = ${rawSum}`;
  if (wordMultiplier > 1) {
    detailStr += ` | Умножение слова: x${wordMultiplier} (${wordBonusNames.join(', ')}) ➔ ${finalScore} очк.`;
  } else {
    detailStr += ` ➔ ${finalScore} очк.`;
  }

  return { score: finalScore, detail: detailStr };
}

function calculateWordScore(
  cells: { row: number; col: number; tile: BoardTile }[],
  newlyPlaced: PlacedTile[]
): number {
  return calculateWordScoreDetailed(cells, newlyPlaced).score;
}

export function findBestMoveForAI(
  board: BoardCell[][],
  aiRack: Tile[],
  dictionary: Gaddag,
  difficulty: 'easy' | 'medium' | 'hard' = 'hard'
): BestMove | null {
  const firstMove = isBoardEmpty(board);
  const possibleMoves: BestMove[] = [];
  const seenMoveKeys = new Set<string>();

  const canFormWithRack = (neededLetters: string[]): Tile[] | null => {
    if (neededLetters.length === 0 || neededLetters.length > aiRack.length) return null;
    const resultTiles: Tile[] = [];
    const usedIds = new Set<string>();

    for (const letter of neededLetters) {
      const upper = letter.toUpperCase();
      const match = aiRack.find(t => !usedIds.has(t.id) && t.letter.toUpperCase() === upper);
      if (match) {
        usedIds.add(match.id);
        resultTiles.push(match);
      } else {
        return null;
      }
    }
    return resultTiles;
  };

  const directions: ('h' | 'v')[] = ['h', 'v'];

  for (const dir of directions) {
    const isHoriz = dir === 'h';

    for (let primary = 0; primary < BOARD_SIZE; primary++) {
      for (let startSec = 0; startSec < BOARD_SIZE; startSec++) {
        for (let len = 2; len <= BOARD_SIZE - startSec; len++) {
          const endSec = startSec + len - 1;

          // Check boundaries: cannot start or end mid-word
          const rBefore = isHoriz ? primary : startSec - 1;
          const cBefore = isHoriz ? startSec - 1 : primary;
          const rAfter = isHoriz ? primary : endSec + 1;
          const cAfter = isHoriz ? endSec + 1 : primary;

          if (rBefore >= 0 && rBefore < BOARD_SIZE && cBefore >= 0 && cBefore < BOARD_SIZE && board[rBefore][cBefore] !== null) {
            continue;
          }
          if (rAfter >= 0 && rAfter < BOARD_SIZE && cAfter >= 0 && cAfter < BOARD_SIZE && board[rAfter][cAfter] !== null) {
            continue;
          }

          let existingCount = 0;
          let newNeededCount = 0;
          let touchesExistingNeighbor = false;
          let coversCenter = false;
          const fixedChars: { index: number; char: string }[] = [];
          const neededLettersIndex: number[] = [];

          for (let i = 0; i < len; i++) {
            const sec = startSec + i;
            const r = isHoriz ? primary : sec;
            const c = isHoriz ? sec : primary;

            if (r === 7 && c === 7) coversCenter = true;

            const existingCell = board[r][c];
            if (existingCell !== null) {
              existingCount++;
              fixedChars.push({ index: i, char: existingCell.letter.toUpperCase() });
            } else {
              newNeededCount++;
              neededLettersIndex.push(i);

              const neighbors = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
              for (const [nr, nc] of neighbors) {
                if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] !== null) {
                  touchesExistingNeighbor = true;
                }
              }
            }
          }

          if (newNeededCount === 0 || newNeededCount > aiRack.length) continue;

          if (firstMove) {
            if (!coversCenter) continue;
          } else {
            if (existingCount === 0 && !touchesExistingNeighbor) continue;
          }

          const candidateWords = dictionary.getWordsOfLength(len);
          if (candidateWords.length === 0) continue;

          for (const candWord of candidateWords) {
            const candUpper = candWord.toUpperCase();

            let matchesFixed = true;
            for (let k = 0; k < fixedChars.length; k++) {
              if (candUpper[fixedChars[k].index] !== fixedChars[k].char) {
                matchesFixed = false;
                break;
              }
            }
            if (!matchesFixed) continue;

            const neededForCand: string[] = [];
            for (let k = 0; k < neededLettersIndex.length; k++) {
              neededForCand.push(candUpper[neededLettersIndex[k]]);
            }

            const matchedTiles = canFormWithRack(neededForCand);
            if (!matchedTiles) continue;

            const placedTiles: PlacedTile[] = [];
            let tileIdx = 0;
            for (let i = 0; i < len; i++) {
              const sec = startSec + i;
              const r = isHoriz ? primary : sec;
              const c = isHoriz ? sec : primary;

              if (board[r][c] === null) {
                placedTiles.push({
                  row: r,
                  col: c,
                  tile: matchedTiles[tileIdx++]
                });
              }
            }

            const moveKey = placedTiles.map(p => `${p.row},${p.col}:${p.tile.letter}`).join('|');
            if (seenMoveKeys.has(moveKey)) continue;
            seenMoveKeys.add(moveKey);

            const valResult = validateMove(board, placedTiles, firstMove, dictionary);
            if (valResult.valid) {
              possibleMoves.push({
                score: valResult.score,
                word: candUpper,
                placedTiles,
                breakdownDetails: valResult.breakdownDetails
              });
            }
          }
        }
      }
    }
  }

  if (possibleMoves.length === 0) return null;

  possibleMoves.sort((a, b) => b.score - a.score);

  if (difficulty === 'easy' && possibleMoves.length > 3) {
    return possibleMoves[Math.min(possibleMoves.length - 1, 2)];
  } else if (difficulty === 'medium' && possibleMoves.length > 2) {
    return possibleMoves[Math.min(possibleMoves.length - 1, 1)];
  }

  return possibleMoves[0];
}

