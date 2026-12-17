import React, { useState, useRef } from 'react';
import { Tile } from '../types';
import { Check, Lightbulb, RefreshCw, Undo2, Shuffle, SkipForward } from 'lucide-react';

interface RackProps {
  rack: Tile[];
  selectedTileId: string | null;
  hasPlacedTiles: boolean;
  onSelectTile: (tile: Tile) => void;
  onDropTileOnCell?: (row: number, col: number, tile: Tile) => void;
  onConfirmMove: () => void;
  onRecallTiles: () => void;
  onShuffleRack: () => void;
  onExchangeTiles: () => void;
  onPassTurn: () => void;
  onGetHint: () => void;
  disabled: boolean;
}

export const Rack: React.FC<RackProps> = ({
  rack,
  selectedTileId,
  hasPlacedTiles,
  onSelectTile,
  onDropTileOnCell,
  onConfirmMove,
  onRecallTiles,
  onShuffleRack,
  onExchangeTiles,
  onPassTurn,
  onGetHint,
  disabled,
}) => {
  const [draggingTile, setDraggingTile] = useState<{
    tile: Tile;
    x: number;
    y: number;
  } | null>(null);

  const activePointerIdRef = useRef<number | null>(null);
  const dragStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const isDraggingRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent, tile: Tile) => {
    if (disabled) return;
    activePointerIdRef.current = e.pointerId;
    dragStartPosRef.current = { x: e.clientX, y: e.clientY };
    isDraggingRef.current = false;

    const onPointerMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== activePointerIdRef.current) return;
      const dx = Math.abs(moveEvent.clientX - (dragStartPosRef.current?.x || 0));
      const dy = Math.abs(moveEvent.clientY - (dragStartPosRef.current?.y || 0));

      if (dx > 4 || dy > 4) {
        isDraggingRef.current = true;
        setDraggingTile({
          tile,
          x: moveEvent.clientX,
          y: moveEvent.clientY,
        });
      }
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== activePointerIdRef.current) return;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      if (isDraggingRef.current) {
        setDraggingTile(null);
        const dropEl = document.elementFromPoint(upEvent.clientX, upEvent.clientY);
        const cellEl = dropEl?.closest('[data-board-cell="true"]');
        if (cellEl && onDropTileOnCell) {
          const rowStr = cellEl.getAttribute('data-row');
          const colStr = cellEl.getAttribute('data-col');
          if (rowStr !== null && colStr !== null) {
            onDropTileOnCell(parseInt(rowStr, 10), parseInt(colStr, 10), tile);
          }
        }
      }
      activePointerIdRef.current = null;
      isDraggingRef.current = false;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  return (
    <div className="w-full max-w-2xl mx-auto my-1.5 sm:my-3 px-2 select-none">
      {/* Floating Pointer Drag Tile Preview */}
      {draggingTile && (
        <div
          className="fixed pointer-events-none z-50 w-11 h-12 rounded-xl bg-amber-300 text-amber-950 border-2 border-amber-100 ring-4 ring-amber-400/50 flex flex-col items-center justify-center p-1 font-extrabold shadow-2xl -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${draggingTile.x}px`,
            top: `${draggingTile.y}px`,
          }}
        >
          <span className="text-xl leading-none">{draggingTile.tile.letter}</span>
          <span className="text-[10px] font-bold text-amber-800 leading-none mt-0.5">
            {draggingTile.tile.points}
          </span>
        </div>
      )}

      <div className="bg-amber-950/90 border border-amber-800/80 rounded-2xl p-2 sm:p-3 lg:p-4 shadow-2xl backdrop-blur-md flex flex-col items-center gap-2 sm:gap-3">
        {/* Rack Tiles Container */}
        <div className="flex flex-wrap justify-center items-center gap-1.5 sm:gap-2 p-1.5 sm:p-2 bg-amber-900/40 rounded-xl border border-amber-800/40 min-h-[56px] sm:min-h-[68px] w-full">
          {rack.length === 0 ? (
            <div className="text-amber-300/60 text-xs py-2">
              Нет доступных фишек в руке
            </div>
          ) : (
            rack.map(tile => {
              const isSelected = selectedTileId === tile.id;
              return (
                <div
                  key={tile.id}
                  role="button"
                  tabIndex={0}
                  onPointerDown={e => handlePointerDown(e, tile)}
                  onClick={() => !disabled && onSelectTile(tile)}
                  className={`w-9 h-10 sm:w-11 sm:h-12 rounded-xl flex flex-col items-center justify-center p-1 font-extrabold shadow-lg transition-all transform duration-150 active:scale-95 touch-none select-none ${
                    isSelected
                      ? 'bg-amber-300 text-amber-950 border-2 border-amber-100 ring-4 ring-amber-400/50 -translate-y-2 scale-105'
                      : 'bg-gradient-to-b from-amber-100 to-amber-200 text-amber-950 border border-amber-300 hover:-translate-y-1 hover:brightness-105'
                  } ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}`}
                >
                  <span className="text-lg sm:text-xl leading-none pointer-events-none">{tile.letter}</span>
                  <span className="text-[10px] font-bold text-amber-800 leading-none mt-0.5 pointer-events-none">
                    {tile.points}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap justify-center items-center gap-2 w-full">
          {hasPlacedTiles ? (
            <>
              <button
                onClick={onConfirmMove}
                disabled={disabled}
                className="flex items-center gap-2 px-3.5 sm:px-5 py-1.5 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-900/40 border border-emerald-400/40 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
              >
                <Check className="w-5 h-5 text-emerald-100" />
                <span>Подтвердить ход</span>
              </button>

              <button
                onClick={onRecallTiles}
                disabled={disabled}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2.5 rounded-xl bg-amber-800 hover:bg-amber-700 text-amber-100 font-semibold text-xs border border-amber-600/40 shadow transition-all"
              >
                <Undo2 className="w-4 h-4 text-amber-300" />
                <span>Вернуть фишки</span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onGetHint}
                disabled={disabled}
                className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-amber-700/80 hover:bg-amber-600 text-amber-100 text-xs font-semibold border border-amber-500/40 shadow transition-all"
              >
                <Lightbulb className="w-4 h-4 text-amber-300" />
                <span>Подсказка</span>
              </button>

              <button
                onClick={onShuffleRack}
                disabled={disabled}
                className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-amber-900/80 hover:bg-amber-800 text-amber-200 text-xs font-medium border border-amber-700/50 transition-all"
              >
                <Shuffle className="w-4 h-4 text-amber-400" />
                <span>Перемешать</span>
              </button>

              <button
                onClick={onExchangeTiles}
                disabled={disabled}
                className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-amber-900/80 hover:bg-amber-800 text-amber-200 text-xs font-medium border border-amber-700/50 transition-all"
              >
                <RefreshCw className="w-4 h-4 text-amber-400" />
                <span>Обменять</span>
              </button>

              <button
                onClick={onPassTurn}
                disabled={disabled}
                className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-amber-900/80 hover:bg-amber-800 text-amber-200 text-xs font-medium border border-amber-700/50 transition-all"
              >
                <SkipForward className="w-4 h-4 text-amber-400" />
                <span>Пропустить ход</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
