import React from 'react';
import { PositionEvaluation } from '../analysis/types';

export interface EvalBarProps {
  evaluation?: PositionEvaluation | null;
  orientation?: 'white' | 'black';
  compact?: boolean;
}

export const EvalBar: React.FC<EvalBarProps> = ({
  evaluation,
  orientation = 'white',
  compact = false,
}) => {
  const winPercent = evaluation ? evaluation.winProbabilityWhite : 50;
  const isFlipped = orientation === 'black';

  // Format evaluation text
  let scoreText = '0.0';
  let isMate = false;

  if (evaluation) {
    if (evaluation.mate !== undefined) {
      isMate = true;
      scoreText = `M${Math.abs(evaluation.mate)}`;
    } else {
      const pawns = evaluation.scoreNormalizedWhite / 100;
      scoreText = (pawns >= 0 ? '+' : '') + pawns.toFixed(1);
    }
  }

  // Display percentage for white portion
  // If orientation is white: white is at the bottom, black is at the top
  // In a vertical column, height of white is winPercent%
  const whiteHeightPercent = isFlipped ? 100 - winPercent : winPercent;

  if (compact) {
    return (
      <div className="flex items-center gap-2 w-full bg-slate-900 border border-slate-800 rounded-lg p-1.5 text-xs">
        <span className="font-mono font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-200">
          {scoreText}
        </span>
        <div className="flex-1 h-2 rounded-full overflow-hidden bg-slate-700 flex">
          <div
            className="bg-slate-100 transition-all duration-300 h-full"
            style={{ width: `${winPercent}%` }}
          />
          <div
            className="bg-slate-900 transition-all duration-300 h-full"
            style={{ width: `${100 - winPercent}%` }}
          />
        </div>
        <span className="text-[11px] text-slate-400 font-mono">
          {Math.round(winPercent)}% W
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center h-full min-h-[300px] max-h-[560px] gap-1 select-none">
      {/* Top score label (when Black is winning) */}
      <div className="h-4 flex items-center justify-center">
        {((!isFlipped && winPercent < 48) || (isFlipped && winPercent > 52)) && (
          <span className="font-mono text-[10px] font-bold px-1 py-0.5 rounded bg-slate-900 text-slate-200 border border-slate-700 shadow-xs">
            {scoreText}
          </span>
        )}
      </div>

      {/* Thin Bar Container */}
      <div
        className="relative flex-1 w-3 sm:w-3.5 rounded-full overflow-hidden bg-slate-900 border border-slate-700/80 shadow-md flex flex-col justify-end"
        title={`Evaluation: ${scoreText} (${Math.round(winPercent)}% White win chance)`}
      >
        {/* Black side (top portion) */}
        <div
          className="w-full bg-[#18181b] transition-all duration-300 ease-out"
          style={{ height: `${100 - whiteHeightPercent}%` }}
        />

        {/* White side (bottom portion) */}
        <div
          className="w-full bg-[#f8fafc] transition-all duration-300 ease-out"
          style={{ height: `${whiteHeightPercent}%` }}
        />

        {/* 50% neutral tick */}
        <div className="absolute top-1/2 left-0 right-0 h-[1.5px] bg-slate-500/50 pointer-events-none" />
      </div>

      {/* Bottom score label (when White is winning or equal) */}
      <div className="h-4 flex items-center justify-center">
        {((!isFlipped && winPercent >= 48) || (isFlipped && winPercent <= 52)) && (
          <span className="font-mono text-[10px] font-bold px-1 py-0.5 rounded bg-white text-slate-900 border border-slate-300 shadow-xs">
            {scoreText}
          </span>
        )}
      </div>
    </div>
  );
};
