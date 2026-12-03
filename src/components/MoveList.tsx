import React, { useEffect, useRef } from 'react';
import { formatEvaluation } from '../analysis/math';
import { AnalyzedMove, PositionEvaluation } from '../analysis/types';
import { ClassificationBadge } from './ClassificationBadge';

export interface MoveListProps {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
  startEvaluation?: PositionEvaluation;
}

interface MoveRow {
  moveNumber: number;
  white?: AnalyzedMove;
  black?: AnalyzedMove;
}

/** Groups moves by move number; works for games that start with Black to move. */
function pairMoves(moves: AnalyzedMove[]): MoveRow[] {
  const rows: MoveRow[] = [];
  for (const m of moves) {
    let row = rows[rows.length - 1];
    if (!row || row.moveNumber !== m.moveNumber || (m.turn === 'w' && row.white) || (m.turn === 'b' && row.black)) {
      row = { moveNumber: m.moveNumber };
      rows.push(row);
    }
    if (m.turn === 'w') row.white = m;
    else row.black = m;
  }
  return rows;
}

export const MoveList: React.FC<MoveListProps> = ({ moves, currentPly, onSelectPly, startEvaluation }) => {
  const activeItemRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Only scroll the list container itself (never the page), and only if the active move is out of view.
  useEffect(() => {
    const container = containerRef.current;
    const activeEl = activeItemRef.current;
    if (!container) return;
    if (!activeEl) {
      if (currentPly === 0) container.scrollTop = 0;
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();

    if (activeRect.top < containerRect.top) {
      container.scrollTop -= containerRect.top - activeRect.top + 8;
    } else if (activeRect.bottom > containerRect.bottom) {
      container.scrollTop += activeRect.bottom - containerRect.bottom + 8;
    }
  }, [currentPly]);

  const rows = pairMoves(moves);

  const renderMove = (move: AnalyzedMove | undefined) => {
    if (!move) return <span className="block px-2 py-1 text-slate-600">{'…'}</span>;
    const isActive = currentPly === move.ply;
    return (
      <button
        type="button"
        ref={isActive ? activeItemRef : null}
        onClick={() => onSelectPly(move.ply)}
        aria-current={isActive ? 'step' : undefined}
        className={`w-full flex items-center justify-between gap-1 px-2 py-1 rounded-lg cursor-pointer transition-all text-left ${
          isActive
            ? 'bg-emerald-500/25 text-emerald-700 dark:text-emerald-200 font-bold border border-emerald-500/40 shadow-xs ring-1 ring-emerald-500/30'
            : 'text-slate-200 hover:bg-slate-800/70 border border-transparent'
        }`}
      >
        <span className="font-semibold truncate">{move.san}</span>
        <ClassificationBadge classification={move.classification} size="sm" showLabel={false} />
      </button>
    );
  };

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto max-h-[380px] lg:max-h-[520px] rounded-2xl bg-slate-900 border border-slate-800 p-2 text-xs select-none"
    >
      {/* Starting Position Row */}
      <button
        type="button"
        onClick={() => onSelectPly(0)}
        aria-current={currentPly === 0 ? 'step' : undefined}
        className={`w-full flex items-center justify-between px-3 py-1.5 mb-1.5 rounded-lg cursor-pointer transition-colors ${
          currentPly === 0
            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-500/40 shadow-xs'
            : 'text-slate-400 hover:bg-slate-800/60 border border-transparent'
        }`}
      >
        <span className="font-medium">Game Start</span>
        <span className="font-mono text-[11px] text-slate-500">
          {startEvaluation ? formatEvaluation(startEvaluation) : ''}
        </span>
      </button>

      <div className="w-full divide-y divide-slate-800/50">
        {rows.map((row, idx) => (
          <div
            key={`${row.moveNumber}-${idx}`}
            className="grid grid-cols-12 gap-1 py-1 items-center rounded-md transition-colors px-1"
          >
            <div className="col-span-2 text-slate-500 font-mono text-[11px] font-semibold pl-1">
              {row.moveNumber}.
            </div>
            <div className="col-span-5 min-w-0">{renderMove(row.white)}</div>
            <div className="col-span-5 min-w-0">{row.black ? renderMove(row.black) : null}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
