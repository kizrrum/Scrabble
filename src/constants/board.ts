import { BonusType } from '../types';

export const BOARD_SIZE = 15;

const TW_COORDS: [number, number][] = [
  [0, 0], [0, 7], [0, 14],
  [7, 0], [7, 14],
  [14, 0], [14, 7], [14, 14]
];

const DW_COORDS: [number, number][] = [
  [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6],
  [8, 8], [9, 9], [10, 10], [11, 11], [12, 12], [13, 13],
  [1, 13], [2, 12], [3, 11], [4, 10], [5, 9], [6, 8],
  [8, 6], [9, 5], [10, 4], [11, 3], [12, 2], [13, 1]
];

const TL_COORDS: [number, number][] = [
  [0, 3], [0, 11],
  [2, 6], [2, 8],
  [3, 0], [3, 7], [3, 14],
  [6, 2], [6, 12],
  [7, 3], [7, 11],
  [8, 2], [8, 12],
  [11, 0], [11, 7], [11, 14],
  [12, 6], [12, 8],
  [14, 3], [14, 11]
];

const DL_COORDS: [number, number][] = [
  [0, 1], [0, 13], [1, 0], [1, 14], [1, 5], [1, 9],
  [2, 4], [2, 10], [3, 3], [3, 11], [4, 2], [4, 12],
  [5, 1], [5, 13], [5, 5], [5, 9], [6, 0], [6, 14],
  [6, 6], [6, 8], [8, 6], [8, 8], [9, 5], [9, 9],
  [10, 2], [10, 12], [11, 3], [11, 11], [12, 4], [12, 10],
  [13, 5], [13, 9], [13, 0], [13, 14], [14, 1], [14, 13]
];

export function getBonusType(row: number, col: number): BonusType {
  if (row === 7 && col === 7) return 'CENTER';
  if (TW_COORDS.some(([r, c]) => r === row && c === col)) return 'TW';
  if (DW_COORDS.some(([r, c]) => r === row && c === col)) return 'DW';
  if (TL_COORDS.some(([r, c]) => r === row && c === col)) return 'TL';
  if (DL_COORDS.some(([r, c]) => r === row && c === col)) return 'DL';
  return 'NORMAL';
}
