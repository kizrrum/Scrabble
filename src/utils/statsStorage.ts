export interface GameStats {
  gamesPlayed: number;
  gamesWon: number;
  gamesLost: number;
  pvpGamesPlayed: number;
  pvpGamesWon: number;
  totalWordsFormed: number;
  totalPointsScored: number;
  bestWord: { word: string; score: number } | null;
  longestWord: string;
  hintsUsed: number;
  recentGames: Array<{
    id: string;
    date: string;
    mode: 'single' | 'pvp';
    humanScore: number;
    opponentScore: number;
    result: 'win' | 'loss' | 'draw';
  }>;
}

const STATS_KEY = 'erudit_game_stats_v1';

export function getGameStats(): GameStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.gamesPlayed === 'number') {
        // Миграция старых сохранений: поле hintsUsed появилось позже.
        return {
          ...parsed,
          hintsUsed: typeof parsed.hintsUsed === 'number' ? parsed.hintsUsed : 0,
        } as GameStats;
      }
    }
  } catch (e) {
    console.error('Failed to parse game stats:', e);
  }

  return {
    gamesPlayed: 0,
    gamesWon: 0,
    gamesLost: 0,
    pvpGamesPlayed: 0,
    pvpGamesWon: 0,
    totalWordsFormed: 0,
    totalPointsScored: 0,
    bestWord: null,
    longestWord: '',
    recentGames: [],
    hintsUsed: 0,
  };
}

// Фиксируем каждое использование подсказки (один раз за ход — дедуп на стороне UI).
export function recordHintUsed() {
  const stats = getGameStats();
  stats.hintsUsed = (typeof stats.hintsUsed === 'number' ? stats.hintsUsed : 0) + 1;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch (e) {}
}

export function recordWordStats(words: string[], points: number) {
  const stats = getGameStats();
  stats.totalWordsFormed += words.length;
  stats.totalPointsScored += points;

  for (const word of words) {
    const upper = word.toUpperCase();
    if (upper.length > stats.longestWord.length) {
      stats.longestWord = upper;
    }
    if (!stats.bestWord || points > stats.bestWord.score) {
      stats.bestWord = { word: upper, score: points };
    }
  }

  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch (e) {}
}

export function recordGameResult(
  mode: 'single' | 'pvp',
  humanScore: number,
  opponentScore: number,
  isWin: boolean
) {
  const stats = getGameStats();
  stats.gamesPlayed += 1;
  if (mode === 'pvp') {
    stats.pvpGamesPlayed += 1;
    if (isWin) stats.pvpGamesWon += 1;
  }

  if (humanScore > opponentScore) {
    stats.gamesWon += 1;
  } else if (humanScore < opponentScore) {
    stats.gamesLost += 1;
  }

  const resultStr = humanScore > opponentScore ? 'win' : humanScore < opponentScore ? 'loss' : 'draw';

  stats.recentGames.unshift({
    id: Math.random().toString(36).substring(2, 9),
    date: new Date().toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
    mode,
    humanScore,
    opponentScore,
    result: resultStr,
  });

  if (stats.recentGames.length > 20) {
    stats.recentGames = stats.recentGames.slice(0, 20);
  }

  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch (e) {}
}

export function resetGameStats(): GameStats {
  const fresh: GameStats = {
    gamesPlayed: 0,
    gamesWon: 0,
    gamesLost: 0,
    pvpGamesPlayed: 0,
    pvpGamesWon: 0,
    totalWordsFormed: 0,
    totalPointsScored: 0,
    bestWord: null,
    longestWord: '',
    recentGames: [],
    hintsUsed: 0,
  };
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(fresh));
  } catch (e) {}
  return fresh;
}
