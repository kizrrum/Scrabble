import React from 'react';
import { BoardCell, PlacedTile } from '../types';
import { BOARD_SIZE, getBonusType } from '../constants/board';
import { Star } from 'lucide-react';

interface BoardProps {
  board: BoardCell[][];
  placedTiles: PlacedTile[];
  selectedBoardPos: { row: number; col: number } | null;
  hintCells: { row: number; col: number }[];
  onCellClick: (row: number, col: number) => void;
  onCellDrop: (row: number, col: number, droppedTile?: any) => void;
  disabled: boolean;
}

export const Board: React.FC<BoardProps> = ({
  board,
  placedTiles,
  selectedBoardPos,
  hintCells,
  onCellClick,
  onCellDrop,
  disabled,
}) => {
  const getCellBonusStyle = (row: number, col: number) => {
    const bonus = getBonusType(row, col);
    switch (bonus) {
      case 'TW':
        return {
          bg: 'bg-rose-700 text-rose-50 border-rose-500/80',
          label: '3Ш',
          title: 'Тройное слово (x3)',
        };
      case 'DW':
        return {
          bg: 'bg-amber-600 text-amber-50 border-amber-400/80',
          label: '2Ш',
          title: 'Двойное слово (x2)',
        };
      case 'TL':
        return {
          bg: 'bg-indigo-700 text-indigo-50 border-indigo-500/80',
          label: '3Б',
          title: 'Тройная буква (x3)',
        };
      case 'DL':
        return {
          bg: 'bg-emerald-600 text-emerald-50 border-emerald-400/80',
          label: '2Б',
          title: 'Двойная буква (x2)',
        };
      case 'CENTER':
        return {
          bg: 'bg-amber-500 text-amber-950 border-amber-300',
          label: '★',
          title: 'Стартовая клетка (x2)',
        };
      default:
        return {
          bg: 'bg-emerald-900/80 text-emerald-200/50 border-emerald-800/80 hover:bg-emerald-800/80',
          label: '',
          title: 'Клетка поля',
        };
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, row: number, col: number) => {
    e.preventDefault();
    if (disabled) return;
    try {
      const dataStr = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('application/json');
      if (dataStr) {
        const tile = JSON.parse(dataStr);
        onCellDrop(row, col, tile);
        return;
      }
    } catch (err) {}
    onCellDrop(row, col);
  };

  return (
    <div className="w-full h-full flex justify-center items-center my-0 px-0">
      {/* Outer Scrabble Board Frame */}
      <div className="felt-board-surface p-1.5 sm:p-3.5 rounded-2xl border-4 border-emerald-800/90 w-full h-full max-w-[min(82vh,850px)] max-h-[min(82vh,850px)] aspect-square flex flex-col justify-center shadow-2xl overflow-hidden">
        <div
          className="grid gap-[1.5px] sm:gap-[2.5px] w-full h-full"
          style={{
            gridTemplateColumns: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: BOARD_SIZE }).map((_, r) =>
            Array.from({ length: BOARD_SIZE }).map((_, c) => {
              const committedTile = board[r][c];
              const previewTile = placedTiles.find(p => p.row === r && p.col === c);
              const displayTile = previewTile ? previewTile.tile : committedTile;
              const isNewlyPlaced = !!previewTile;
              const isSelected =
                selectedBoardPos?.row === r && selectedBoardPos?.col === c;
              const isHint = hintCells.some(h => h.row === r && h.col === c);
              const bonusStyle = getCellBonusStyle(r, c);

              return (
                <div
                  key={`cell-${r}-${c}`}
                  data-board-cell="true"
                  data-row={r}
                  data-col={c}
                  onClick={() => !disabled && onCellClick(r, c)}
                  onDragOver={handleDragOver}
                  onDrop={e => handleDrop(e, r, c)}
                  title={`[${r + 1}, ${c + 1}] ${bonusStyle.title}`}
                  className={`relative aspect-square w-full h-full min-w-0 min-h-0 rounded-[2.5px] sm:rounded-md flex items-center justify-center cursor-pointer select-none border transition-all duration-150 overflow-hidden ${
                    isSelected
                      ? 'ring-2 ring-yellow-300 ring-offset-1 ring-offset-emerald-950 z-10 scale-105'
                      : ''
                  } ${
                    isHint ? 'ring-2 ring-emerald-300 bg-emerald-700 animate-pulse' : ''
                  } ${bonusStyle.bg}`}
                >
                  {displayTile ? (
                    <div
                      className={`pointer-events-none absolute inset-[1px] sm:inset-[2px] rounded-[2px] sm:rounded flex flex-col items-center justify-center shadow-md border overflow-hidden ${
                        isNewlyPlaced
                          ? 'bg-gradient-to-b from-[#fde68a] to-[#f59e0b] text-amber-950 border-amber-200 shadow-amber-900/60 ring-1 ring-amber-400'
                          : 'bg-gradient-to-b from-[#fef3c7] to-[#fde68a] text-amber-950 border-amber-300/90'
                      }`}
                    >
                      <span className="font-black text-[11px] min-[400px]:text-xs sm:text-lg md:text-xl leading-none text-amber-950">
                        {displayTile.letter}
                      </span>
                      <span className="text-[6.5px] min-[400px]:text-[8px] sm:text-[10px] md:text-xs font-black text-amber-900/90 leading-none mt-[0.5px]">
                        {displayTile.points}
                      </span>
                    </div>
                  ) : (
                    <span className="pointer-events-none font-extrabold text-[8px] min-[400px]:text-[9.5px] sm:text-xs md:text-sm tracking-tighter opacity-90 leading-none">
                      {bonusStyle.label === '★' ? (
                        <Star className="w-2.5 h-2.5 min-[400px]:w-3 min-[400px]:h-3 sm:w-4 sm:h-4 fill-amber-950 text-amber-950" />
                      ) : (
                        bonusStyle.label
                      )}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

