import React, { useState } from 'react';
import { User, Bot, Layers, Trophy, Zap, History, ChevronDown, ChevronUp, Calculator } from 'lucide-react';
import { PlayerRole, GameMode } from '../types';

export interface MoveHistoryItem {
  player: string;
  word: string;
  points: number;
  time: string;
  breakdown?: string;
}

interface ScoreboardProps {
  humanScore: number;
  aiScore: number;
  currentPlayer: PlayerRole;
  bagCount: number;
  gameOver: boolean;
  winnerMessage?: string;
  mode?: GameMode;
  p1Name?: string;
  p2Name?: string;
  myRole?: 'p1' | 'p2' | 'spectator';
  turnRole?: 'p1' | 'p2';
  moveHistory?: MoveHistoryItem[];
}

export const Scoreboard: React.FC<ScoreboardProps> = ({
  humanScore,
  aiScore,
  currentPlayer,
  bagCount,
  gameOver,
  winnerMessage,
  mode = 'single',
  p1Name = 'Игрок 1',
  p2Name = 'Игрок 2',
  myRole = 'p1',
  turnRole = 'p1',
  moveHistory = [],
}) => {
  const [showHistory, setShowHistory] = useState(false);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const isSpectator = mode === 'pvp' && myRole === 'spectator';
  const isMyTurn = !isSpectator && currentPlayer === 'human' && !gameOver;

  let leftName = 'Вы';
  let rightName = 'ИИ Соперник';
  let isRightBot = true;

  if (mode === 'pvp') {
    isRightBot = false;
    if (isSpectator) {
      leftName = p1Name || 'Игрок 1';
      rightName = p2Name || 'Игрок 2';
    } else if (myRole === 'p1') {
      leftName = p1Name ? `${p1Name} (Вы)` : 'Вы';
      rightName = p2Name || 'Игрок 2';
    } else {
      leftName = p2Name ? `${p2Name} (Вы)` : 'Вы';
      rightName = p1Name || 'Игрок 1';
    }
  }

  return (
    <div className="w-full my-1">
      <div className="bg-amber-950/90 border-2 border-amber-800/80 rounded-2xl p-2 lg:p-3 shadow-xl backdrop-blur-md flex flex-col gap-2 lg:gap-2.5">
        {/* Top Section: 2 Player Score Cards */}
        <div className="grid grid-cols-2 gap-2">
          {/* You (Left Card) */}
          <div
            className={`flex items-center gap-2 p-1.5 sm:p-2.5 rounded-xl border transition-all relative overflow-hidden ${
              isMyTurn
                ? 'bg-amber-800/80 border-amber-400 shadow-md ring-2 ring-amber-400/40'
                : 'bg-amber-900/40 border-amber-800/50 text-amber-200/80'
            }`}
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-700/80 flex items-center justify-center text-amber-200 border border-amber-500/30 shrink-0">
              <User className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/90 truncate">
                {leftName}
              </div>
              <div className="text-lg sm:text-xl font-black text-amber-100 leading-none mt-0.5">
                {humanScore}{' '}
                <span className="text-[10px] font-normal text-amber-300">очков</span>
              </div>
            </div>
            {isMyTurn && (
              <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-amber-400 text-amber-950 font-bold text-[9px] animate-pulse">
                Ваш ход
              </span>
            )}
          </div>

          {/* Opponent (Right Card) */}
          <div
            className={`flex items-center gap-2 p-1.5 sm:p-2.5 rounded-xl border transition-all relative overflow-hidden ${
              !isMyTurn && !gameOver
                ? 'bg-amber-800/80 border-amber-400 shadow-md ring-2 ring-amber-400/40'
                : 'bg-amber-900/40 border-amber-800/50 text-amber-200/80'
            }`}
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-700/80 flex items-center justify-center text-amber-200 border border-amber-500/30 shrink-0">
              {isRightBot ? (
                <Bot className="w-4 h-4 text-amber-300" />
              ) : (
                <User className="w-4 h-4 text-amber-300" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/90 truncate">
                {rightName}
              </div>
              <div className="text-lg sm:text-xl font-black text-amber-100 leading-none mt-0.5">
                {aiScore}{' '}
                <span className="text-[10px] font-normal text-amber-300">очков</span>
              </div>
            </div>
            {!isMyTurn && !gameOver && (
              <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-amber-500 text-amber-950 font-bold text-[9px] animate-pulse">
                {isRightBot ? 'Думает...' : 'Ход'}
              </span>
            )}
          </div>
        </div>

        {/* Bag Count & Status Row */}
        <div className="flex items-center justify-between px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-amber-900/40 border border-amber-800/40 text-xs">
          <div className="flex items-center gap-1.5 text-amber-200/90 font-medium">
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span>
              В мешке: <strong className="text-amber-100 font-bold text-sm">{bagCount}</strong> ф.
            </span>
          </div>

          <div className="flex items-center gap-1">
            {gameOver ? (
              winnerMessage && (
                <span className="flex items-center gap-1 text-amber-300 font-bold text-xs animate-pulse">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  {winnerMessage}
                </span>
              )
            ) : isSpectator ? (
              <span className="text-amber-300 font-medium text-xs flex items-center gap-1">
                👁️ Трансляция ({turnRole === 'p1' ? p1Name : p2Name} ходит)
              </span>
            ) : isMyTurn ? (
              <span className="flex items-center gap-1 text-emerald-400 font-bold text-xs">
                <Zap className="w-3.5 h-3.5 fill-emerald-400" />
                Ваш ход
              </span>
            ) : (
              <span className="text-amber-300/80 font-medium text-xs">
                {mode === 'pvp' ? 'Ход соперника' : 'Ход ИИ...'}
              </span>
            )}
          </div>
        </div>

        {/* Expandable Move History & Calculation Breakdown Toggle */}
        <div className="pt-1 border-t border-amber-800/40">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="w-full flex items-center justify-between px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-amber-900/30 hover:bg-amber-800/40 border border-amber-700/30 text-amber-200 text-xs font-semibold transition-all group"
          >
            <span className="flex items-center gap-2">
              <History className="w-3.5 h-3.5 text-amber-400 group-hover:rotate-[-12deg] transition-transform" />
              История ходов и расчёт очков
              {moveHistory.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/30">
                  {moveHistory.length}
                </span>
              )}
            </span>
            <span className="flex items-center gap-1 text-[11px] text-amber-300/80">
              {showHistory ? 'Свернуть' : 'Подробнее'}
              {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </span>
          </button>

          {/* History List */}
          {showHistory && (
            <div className="mt-2 flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1 text-xs">
              {moveHistory.length === 0 ? (
                <div className="text-center py-4 text-amber-300/60 text-xs italic">
                  Ходов пока не было. Сделайте первый ход на поле!
                </div>
              ) : (
                moveHistory.map((item, idx) => {
                  const isExpanded = expandedIndex === idx;
                  return (
                    <div
                      key={idx}
                      className="bg-amber-900/50 hover:bg-amber-900/70 border border-amber-700/40 rounded-xl p-2.5 transition-colors text-amber-100"
                    >
                      <div
                        className="flex items-center justify-between cursor-pointer"
                        onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-amber-200 truncate">{item.player}</span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-950/80 border border-amber-600/50 text-amber-300 font-mono font-bold uppercase tracking-wider text-[11px]">
                            {item.word}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-bold px-2 py-0.5 rounded-md border ${
                              item.points < 0
                                ? 'text-red-300 bg-red-950/60 border-red-500/30'
                                : 'text-emerald-400 bg-emerald-950/60 border-emerald-500/30'
                            }`}
                          >
                            {item.points >= 0 ? `+${item.points}` : `−${Math.abs(item.points)}`} б.
                          </span>
                          <span className="text-[10px] text-amber-400/60">{item.time}</span>
                          {item.breakdown && (
                            <Calculator className={`w-3.5 h-3.5 text-amber-400 transition-transform ${isExpanded ? 'scale-110 text-amber-200' : 'opacity-70'}`} />
                          )}
                        </div>
                      </div>

                      {/* Detailed calculation breakdown if available or toggled */}
                      {item.breakdown && (isExpanded || moveHistory.length === 1) && (
                        <div className="mt-2 pt-2 border-t border-amber-800/40 text-[11px] text-amber-200/90 font-mono bg-amber-950/60 p-2 rounded-lg leading-relaxed">
                          <div className="text-[10px] text-amber-400/80 uppercase tracking-wider font-sans font-bold mb-1 flex items-center gap-1">
                            <Calculator className="w-3 h-3 text-amber-400" /> Формула расчёта:
                          </div>
                          {item.breakdown.split(' | ').map((part, pIdx) => (
                            <div key={pIdx} className="text-amber-100/90 py-0.5 border-b border-amber-900/40 last:border-0">
                              {part}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

