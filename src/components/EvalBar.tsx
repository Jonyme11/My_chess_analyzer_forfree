import React from 'react';
import { formatEvaluation } from '../analysis/math';
import { PositionEvaluation } from '../analysis/types';

export interface EvalBarProps {
  evaluation?: PositionEvaluation | null;
  orientation?: 'white' | 'black';
  compact?: boolean;
}

const WHITE_HEX = '#f8fafc';
const BLACK_HEX = '#18181b';

export const EvalBar: React.FC<EvalBarProps> = ({
  evaluation,
  orientation = 'white',
  compact = false,
}) => {
  const winPercent = evaluation ? evaluation.winProbabilityWhite : 50;
  const isFlipped = orientation === 'black';
  const scoreText = evaluation ? formatEvaluation(evaluation) : '0.0';
  const whiteAhead = winPercent >= 50;

  if (compact) {
    return (
      <div className="flex items-center gap-2 w-full bg-slate-900 border border-slate-800 rounded-lg p-1.5 text-xs">
        <span className="font-mono font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-200">
          {scoreText}
        </span>
        <div className="flex-1 h-2 rounded-full overflow-hidden flex" style={{ backgroundColor: BLACK_HEX }}>
          <div className="transition-all duration-300 h-full" style={{ width: `${winPercent}%`, backgroundColor: WHITE_HEX }} />
        </div>
        <span className="text-[11px] text-slate-400 font-mono">{Math.round(winPercent)}% W</span>
      </div>
    );
  }

  // The side at the bottom of the board is at the bottom of the bar.
  const bottomIsWhite = !isFlipped;
  const bottomPercent = bottomIsWhite ? winPercent : 100 - winPercent;
  // Show the score at the end of the bar belonging to the side that is ahead.
  const labelAtBottom = whiteAhead === bottomIsWhite;
  const labelStyle = whiteAhead
    ? { backgroundColor: WHITE_HEX, color: BLACK_HEX }
    : { backgroundColor: BLACK_HEX, color: WHITE_HEX };

  return (
    <div
      className="relative h-full w-5 sm:w-6 rounded-md overflow-hidden border border-slate-700/80 shadow-md select-none flex flex-col"
      style={{ backgroundColor: bottomIsWhite ? BLACK_HEX : WHITE_HEX }}
      role="img"
      aria-label={`Evaluation ${scoreText}, ${Math.round(winPercent)}% White win chance`}
      title={`Evaluation: ${scoreText} (${Math.round(winPercent)}% White win chance)`}
    >
      <div className="flex-1" />
      <div
        className="w-full transition-all duration-300 ease-out"
        style={{
          height: `${bottomPercent}%`,
          backgroundColor: bottomIsWhite ? WHITE_HEX : BLACK_HEX,
        }}
      />

      {/* 50% neutral tick */}
      <div className="absolute top-1/2 left-0 right-0 h-px bg-slate-500/60 pointer-events-none" />

      {/* Score label */}
      <span
        className={`absolute left-0 right-0 text-center font-mono font-bold leading-none text-[8px] sm:text-[9px] py-0.5 pointer-events-none ${
          labelAtBottom ? 'bottom-0.5' : 'top-0.5'
        }`}
        style={labelStyle}
      >
        {scoreText.replace(/^\+/, '')}
      </span>
    </div>
  );
};
