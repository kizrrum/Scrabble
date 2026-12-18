export type BonusType = 'TW' | 'DW' | 'TL' | 'DL' | 'CENTER' | 'NORMAL';

export interface Tile {
  id: string;
  letter: string;
  points: number;
}

export interface BoardTile extends Tile {
  isNew?: boolean;
  playerOwner?: 'human' | 'ai' | 'player2';
}

export type BoardCell = BoardTile | null;

export interface PlacedTile {
  row: number;
  col: number;
  tile: Tile;
}

export interface PlayerScore {
  human: number;
  ai: number;
}

export type PlayerRole = 'human' | 'ai' | 'player2';

export interface MoveResult {
  valid: boolean;
  score: number;
  wordsFormed: string[];
  breakdownDetails?: string[];
  reason?: string;
}

export interface BestMove {
  score: number;
  word: string;
  placedTiles: PlacedTile[];
  breakdownDetails?: string[];
}

export interface TestResult {
  id: string;
  name: string;
  description: string;
  passed: boolean;
  durationMs: number;
  details: string[];
  error?: string;
}

export interface TestSuiteSummary {
  total: number;
  passed: number;
  failed: number;
  durationMs: number;
  results: TestResult[];
}

export type GameMode = 'single' | 'pvp';

export interface ChatMessage {
  sender: string;
  text: string;
  timestamp: string;
}

export interface GameStatsRecord {
  date: string;
  mode: string;
  myScore: number;
  opponentScore: number;
  result: 'win' | 'loss' | 'draw';
  avgScorePerTurn: number;
}

export interface GameStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  totalHumanPoints: number;
  totalHumanMoves: number;
  totalAiPoints: number;
  totalAiMoves: number;
  bestWord: string;
  bestWordScore: number;
  recentGames: GameStatsRecord[];
}

export interface ActiveRoomInfo {
  code: string;
  p1Name: string;
  p2Name: string;
  p1Score: number;
  p2Score: number;
  status: 'waiting' | 'active' | 'finished';
  created: number;
  turn: 'p1' | 'p2';
  p1Connected?: boolean;
  p2Connected?: boolean;
  spectatable?: boolean;
}

export interface PvPRoomState {
  code: string;
  board: BoardCell[][];
  bagCount: number;
  turn: 'p1' | 'p2';
  status: 'waiting' | 'active' | 'finished';
  myRole: 'p1' | 'p2' | 'spectator';
  myRack: Tile[];
  opponentRackCount: number;
  p1: { name: string; score: number; connected: boolean } | null;
  p2: { name: string; score: number; connected: boolean } | null;
  hints?: { p1: number; p2: number };
  moveHistory: Array<{ player: string; word: string; points: number; time: string; breakdown?: string }>;
  chat: ChatMessage[];
}



