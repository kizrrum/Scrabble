import React from 'react';
import { Play, HelpCircle, BookOpen, FlaskConical, RotateCcw, Users, BarChart3 } from 'lucide-react';
import { GameMode } from '../types';

interface HeaderProps {
  mode: GameMode;
  pvpCode?: string;
  onOpenPvPModal: () => void;
  onOpenStats: () => void;
  onOpenTests: () => void;
  onOpenDictionary: () => void;
  onOpenRules: () => void;
  onNewGame: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  mode,
  pvpCode,
  onOpenPvPModal,
  onOpenStats,
  onOpenTests,
  onOpenDictionary,
  onOpenRules,
  onNewGame,
}) => {
  return (
    <header className="bg-emerald-950/90 text-emerald-100 border-b border-emerald-800/80 shadow-lg px-3 sm:px-4 py-2 lg:py-3 sticky top-0 z-30 backdrop-blur-md">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* Title & Brand */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-amber-950 font-black text-xl lg:text-2xl shadow-md border border-amber-300/60">
            Э
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg lg:text-xl font-bold tracking-tight text-emerald-50 leading-none">
                ЭРУДИТ
              </h1>
              {mode === 'pvp' && (
                <span className="hidden sm:inline-flex bg-amber-600/80 text-amber-100 text-[10px] font-mono px-2 py-0.5 rounded-full border border-amber-400/40">
                  PvP: {pvpCode || 'Лобби'}
                </span>
              )}
            </div>
            <p className="hidden sm:block text-xs text-emerald-300/80 mt-0.5">
              {mode === 'single' ? 'Одиночный режим против ИИ (GADDAG)' : 'Сетевой режим PvP (Socket.io)'}
            </p>
          </div>
        </div>

        {/* Navigation Action Buttons */}
        <div className="flex items-center flex-wrap gap-2">
          <button
            onClick={onOpenStats}
            className="flex items-center gap-1.5 px-2 lg:px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-semibold shadow border border-amber-400/40 transition-all hover:scale-105 active:scale-95"
            title="Статистика и аналитика игр"
          >
            <BarChart3 className="w-4 h-4 text-amber-300" />
            <span className="hidden lg:inline">Статистика</span>
          </button>

          <button
            onClick={onOpenPvPModal}
            className={`flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow border transition-all active:scale-95 ${
              mode === 'pvp'
                ? 'bg-amber-600 text-white border-amber-400 animate-pulse'
                : 'bg-emerald-900/80 hover:bg-emerald-800 text-emerald-100 border-emerald-700/60'
            }`}
            title="Сетевой PvP режим"
          >
            <Users className="w-4 h-4 text-amber-300" />
            <span className="hidden lg:inline">{mode === 'pvp' ? `PvP (${pvpCode || 'Комната'})` : 'PvP Онлайн'}</span>
          </button>

          <button
            onClick={onOpenTests}
            className="flex items-center gap-1.5 px-2 lg:px-3 py-1.5 rounded-lg bg-emerald-800/80 hover:bg-emerald-700 text-emerald-100 text-xs font-semibold shadow border border-emerald-600/40 transition-all active:scale-95"
            title="Запустить автоматическое тестирование"
          >
            <FlaskConical className="w-4 h-4 text-emerald-300" />
            <span className="hidden lg:inline">Тесты</span>
          </button>

          <button
            onClick={onOpenDictionary}
            className="flex items-center gap-1.5 px-2 lg:px-3 py-1.5 rounded-lg bg-emerald-900/70 hover:bg-emerald-800/80 text-emerald-200 text-xs font-medium border border-emerald-700/50 transition-all"
            title="Проверка слов и анаграммы"
          >
            <BookOpen className="w-4 h-4 text-emerald-300" />
            <span className="hidden lg:inline">Словарь</span>
          </button>

          <button
            onClick={onOpenRules}
            className="flex items-center gap-1.5 px-2 lg:px-3 py-1.5 rounded-lg bg-emerald-900/70 hover:bg-emerald-800/80 text-emerald-200 text-xs font-medium border border-emerald-700/50 transition-all"
            title="Правила игры"
          >
            <HelpCircle className="w-4 h-4 text-emerald-300" />
            <span className="hidden lg:inline">Правила</span>
          </button>

          <button
            onClick={onNewGame}
            className="flex items-center gap-1.5 px-2 lg:px-3 py-1.5 rounded-lg bg-rose-900/80 hover:bg-rose-800 text-rose-100 text-xs font-medium border border-rose-700/50 transition-all ml-1 lg:ml-1"
            title="Начать новую игру"
          >
            <RotateCcw className="w-4 h-4 text-rose-300" />
            <span className="hidden lg:inline">Новая игра</span>
          </button>
        </div>
      </div>
    </header>
  );
};


