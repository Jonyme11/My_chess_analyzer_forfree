import React, { useEffect, useRef } from 'react';
import { AnalyzedMove } from '../analysis/types';
import { ClassificationBadge } from './ClassificationBadge';

export interface MoveListProps {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
  onMoveClickStopAutoplay?: () => void;
}

export const MoveList: React.FC<MoveListProps> = ({
  moves,
  currentPly,
  onSelectPly,
  onMoveClickStopAutoplay,
}) => {
  const activeItemRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // STRICT REQUIREMENT: No scrollIntoView() or window.scrollTo() calls!
  // Only scroll the container itself using container.scrollTop, and ONLY if the active move is out of view.
  useEffect(() => {
    const container = containerRef.current;
    const activeEl = activeItemRef.current;
    if (!container || !activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();

    // Out of view above
    if (activeRect.top < containerRect.top) {
      container.scrollTop -= (containerRect.top - activeRect.top + 8);
    }
    // Out of view below
    else if (activeRect.bottom > containerRect.bottom) {
      container.scrollTop += (activeRect.bottom - containerRect.bottom + 8);
    }
  }, [currentPly]);

  const handleMoveSelect = (ply: number) => {
    onMoveClickStopAutoplay?.();
    onSelectPly(ply);
  };

  // Group moves into turns (white move, black move)
  const pairedMoves: { moveNumber: number; white?: AnalyzedMove; black?: AnalyzedMove }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairedMoves.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto max-h-[380px] lg:max-h-[520px] rounded-2xl bg-slate-900 border border-slate-800 p-2 text-xs select-none"
    >
      {/* Starting Position Row */}
      <div
        onClick={() => handleMoveSelect(0)}
        className={`flex items-center justify-between px-3 py-1.5 mb-1.5 rounded-lg cursor-pointer transition-colors ${
          currentPly === 0
            ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40 shadow-xs'
            : 'text-slate-400 hover:bg-slate-800/60'
        }`}
      >
        <span className="font-medium">Game Start</span>
        <span className="font-mono text-[11px] text-slate-500">0.0</span>
      </div>

      {/* Two-Column Table with Compact Rows */}
      <div className="w-full divide-y divide-slate-800/50">
        {pairedMoves.map(({ moveNumber, white, black }) => (
          <div key={moveNumber} className="grid grid-cols-12 gap-1 py-1 items-center hover:bg-slate-800/30 rounded-md transition-colors px-1">
            {/* Move Number Column */}
            <div className="col-span-2 text-slate-500 font-mono text-[11px] font-semibold pl-1">
              {moveNumber}.
            </div>

            {/* White Move Column */}
            <div className="col-span-5">
              {white && (
                <div
                  ref={currentPly === white.ply ? activeItemRef : null}
                  onClick={() => handleMoveSelect(white.ply)}
                  className={`flex items-center justify-between px-2 py-1 rounded-lg cursor-pointer transition-all ${
                    currentPly === white.ply
                      ? 'bg-emerald-500/25 text-emerald-200 font-bold border border-emerald-500/40 shadow-xs ring-1 ring-emerald-500/30'
                      : 'text-slate-200 hover:bg-slate-800/70'
                  }`}
                >
                  <span className="font-semibold">{white.san}</span>
                  <ClassificationBadge classification={white.classification} size="sm" showLabel={false} />
                </div>
              )}
            </div>

            {/* Black Move Column */}
            <div className="col-span-5">
              {black && (
                <div
                  ref={currentPly === black.ply ? activeItemRef : null}
                  onClick={() => handleMoveSelect(black.ply)}
                  className={`flex items-center justify-between px-2 py-1 rounded-lg cursor-pointer transition-all ${
                    currentPly === black.ply
                      ? 'bg-emerald-500/25 text-emerald-200 font-bold border border-emerald-500/40 shadow-xs ring-1 ring-emerald-500/30'
                      : 'text-slate-200 hover:bg-slate-800/70'
                  }`}
                >
                  <span className="font-semibold">{black.san}</span>
                  <ClassificationBadge classification={black.classification} size="sm" showLabel={false} />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
