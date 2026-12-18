import React, { useState, useEffect } from 'react';
import { getGameStats, resetGameStats, GameStats } from '../utils/statsStorage';
import { BarChart3, Trophy, Flame, Target, Award, RotateCcw, X, Swords, BookOpen, History, Loader2 } from 'lucide-react';

interface HistoryRecord {
  timestamp: string;
  mode: 'single' | 'pvp';
  myName: string;
  oppName: string;
  myScore: number;
  oppScore: number;
  result: 'win' | 'loss' | 'draw';
}

interface StatsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatServerTime(ts: string): string {
  try {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return ts;
    return d.toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch {
    return ts;
  }
}

export const StatsModal: React.FC<StatsModalProps> = ({ isOpen, onClose }) => {
  const [stats, setStats] = useState<GameStats>(() => getGameStats());
  const [serverHistory, setServerHistory] = useState<HistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStats(getGameStats());
      setServerHistory([]);
      let cancelled = false;
      setHistoryLoading(true);
      fetch('/api/history?limit=100')
        .then(res => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
        .then(data => {
          if (!cancelled) setServerHistory(Array.isArray(data?.history) ? data.history : []);
        })
        .catch(() => {
          if (!cancelled) setServerHistory([]);
        })
        .finally(() => {
          if (!cancelled) setHistoryLoading(false);
        });
      return () => { cancelled = true; };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const winRate = stats.gamesPlayed > 0
    ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100)
    : 0;

  const avgPoints = stats.totalWordsFormed > 0
    ? Math.round(stats.totalPointsScored / stats.totalWordsFormed)
    : 0;

  const handleReset = () => {
    if (window.confirm('Вы уверены, что хотите сбросить всю статистику игр?')) {
      const fresh = resetGameStats();
      setStats(fresh);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-amber-950 border border-amber-700/80 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-amber-100">
        {/* Modal Header */}
        <div className="p-4 bg-amber-900/80 border-b border-amber-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-amber-50 leading-none">
                Аналитика и Статистика
              </h2>
              <p className="text-xs text-amber-300/80 mt-1">
                Подробная история ваших ходов, побед и рекордов в Эрудит
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-amber-300 hover:text-amber-100 hover:bg-amber-800/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-amber-900/40 border border-amber-800/60 p-3.5 rounded-xl text-center">
              <div className="flex justify-center text-amber-400 mb-1">
                <Trophy className="w-5 h-5" />
              </div>
              <div className="text-2xl font-black text-amber-100">{winRate}%</div>
              <div className="text-[11px] text-amber-300/80 font-medium mt-0.5">Процент побед</div>
              <div className="text-[10px] text-amber-400/60 mt-0.5">{stats.gamesWon} В / {stats.gamesLost} П</div>
            </div>

            <div className="bg-amber-900/40 border border-amber-800/60 p-3.5 rounded-xl text-center">
              <div className="flex justify-center text-amber-400 mb-1">
                <Flame className="w-5 h-5" />
              </div>
              <div className="text-2xl font-black text-amber-100">
                {stats.bestWord ? stats.bestWord.score : 0}
              </div>
              <div className="text-[11px] text-amber-300/80 font-medium mt-0.5">Рекорд за ход</div>
              <div className="text-[10px] text-amber-400/60 mt-0.5 truncate px-1">
                {stats.bestWord ? `"${stats.bestWord.word}"` : '—'}
              </div>
            </div>

            <div className="bg-amber-900/40 border border-amber-800/60 p-3.5 rounded-xl text-center">
              <div className="flex justify-center text-amber-400 mb-1">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="text-2xl font-black text-amber-100">{stats.totalWordsFormed}</div>
              <div className="text-[11px] text-amber-300/80 font-medium mt-0.5">Слов составлено</div>
              <div className="text-[10px] text-amber-400/60 mt-0.5">~{avgPoints} очков/слово</div>
            </div>

            <div className="bg-amber-900/40 border border-amber-800/60 p-3.5 rounded-xl text-center">
              <div className="flex justify-center text-amber-400 mb-1">
                <Swords className="w-5 h-5" />
              </div>
              <div className="text-2xl font-black text-amber-100">{stats.pvpGamesPlayed}</div>
              <div className="text-[11px] text-amber-300/80 font-medium mt-0.5">PvP онлайн матчей</div>
              <div className="text-[10px] text-amber-400/60 mt-0.5">{stats.pvpGamesWon} побед в сети</div>
            </div>
          </div>

          {/* Records & Achievements */}
          <div className="bg-amber-900/30 border border-amber-800/60 rounded-xl p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300/90 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" />
              <span>Личные рекорды</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex justify-between items-center p-2.5 bg-amber-900/40 rounded-lg border border-amber-800/40">
                <span className="text-amber-200/80">Самое длинное слово:</span>
                <span className="font-bold text-amber-100 font-mono tracking-wide">
                  {stats.longestWord || '—'}
                </span>
              </div>

              <div className="flex justify-between items-center p-2.5 bg-amber-900/40 rounded-lg border border-amber-800/40">
                <span className="text-amber-200/80">Всего очков набрано:</span>
                <span className="font-bold text-amber-100 font-mono">
                  {stats.totalPointsScored}
                </span>
              </div>

              <div className="flex justify-between items-center p-2.5 bg-amber-900/40 rounded-lg border border-amber-800/40">
                <span className="text-amber-200/80">Подсказок использовано:</span>
                <span className="font-bold text-amber-100 font-mono">
                  {stats.hintsUsed || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Recent Games Log */}
          <div className="bg-amber-900/30 border border-amber-800/60 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300/90 flex items-center justify-between">
              <span>История последних игр</span>
              <span className="text-[10px] text-amber-400/60 font-normal">
                {stats.recentGames.length} записей
              </span>
            </h3>

            {stats.recentGames.length === 0 ? (
              <div className="text-center py-6 text-xs text-amber-400/60 italic">
                Сыграйте хотя бы одну игру, чтобы здесь появилось время и результаты матчей.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {stats.recentGames.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-amber-900/40 border border-amber-800/40 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          g.result === 'win'
                            ? 'bg-emerald-400'
                            : g.result === 'loss'
                            ? 'bg-red-400'
                            : 'bg-amber-400'
                        }`}
                      />
                      <span className="font-semibold text-amber-100">
                        {g.mode === 'pvp' ? 'PvP Сеть' : 'VS ИИ'}
                      </span>
                      <span className="text-[10px] text-amber-400/60 font-mono">{g.date}</span>
                    </div>

                    <div className="font-mono font-bold">
                      <span className="text-amber-200">{g.humanScore}</span>
                      <span className="text-amber-500 mx-1">:</span>
                      <span className="text-amber-400/80">{g.opponentScore}</span>
                      <span
                        className={`ml-2 text-[10px] uppercase font-sans font-bold ${
                          g.result === 'win'
                            ? 'text-emerald-400'
                            : g.result === 'loss'
                            ? 'text-red-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {g.result === 'win' ? 'Победа' : g.result === 'loss' ? 'Поражение' : 'Ничья'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Server History (from game_history.csv) */}
          <div className="bg-amber-900/30 border border-amber-800/60 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300/90 flex items-center gap-1.5">
              <History className="w-4 h-4 text-amber-400" />
              <span>История партий (хранится на сервере)</span>
            </h3>

            {historyLoading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-amber-400/70">
                <Loader2 className="w-4 h-4 animate-spin" />
                Загрузка...
              </div>
            ) : serverHistory.length === 0 ? (
              <div className="text-center py-6 text-xs text-amber-400/60 italic">
                Пока нет записей. Сервер пишет их в game_history.csv в конце каждой партии.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {serverHistory.map((g, i) => (
                  <div
                    key={`${g.timestamp}-${i}`}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-amber-900/40 border border-amber-800/40 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          g.result === 'win'
                            ? 'bg-emerald-400'
                            : g.result === 'loss'
                            ? 'bg-red-400'
                            : 'bg-amber-400'
                        }`}
                      />
                      <span className="text-[10px] text-amber-400/60 font-mono whitespace-nowrap">
                        {formatServerTime(g.timestamp)}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 text-right">
                      <div className="font-semibold text-amber-100 truncate">
                        {g.myName}
                        <span className="text-amber-500 mx-1.5">vs</span>
                        {g.oppName}
                      </div>
                      <div className="text-[10px] text-amber-400/60">
                        {g.mode === 'pvp' ? 'PvP' : 'Игра с ИИ'}
                      </div>
                    </div>

                    <div className="font-mono font-bold whitespace-nowrap">
                      <span className="text-amber-200">{g.myScore}</span>
                      <span className="text-amber-500 mx-1">:</span>
                      <span className="text-amber-400/80">{g.oppScore}</span>
                      <span
                        className={`ml-2 text-[10px] uppercase font-sans font-bold ${
                          g.result === 'win'
                            ? 'text-emerald-400'
                            : g.result === 'loss'
                            ? 'text-red-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {g.result === 'win' ? 'Победа' : g.result === 'loss' ? 'Поражение' : 'Ничья'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3 bg-amber-900/80 border-t border-amber-800 flex items-center justify-between">
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 text-xs text-red-400/80 hover:text-red-300 hover:bg-red-950/40 px-3 py-1.5 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Сбросить статистику</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-amber-700 hover:bg-amber-600 text-amber-50 text-xs font-semibold rounded-lg shadow transition-all"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
};
