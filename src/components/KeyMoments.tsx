import React from 'react';
import { AnalyzedMove } from '../analysis/types';
import { ClassificationBadge } from './ClassificationBadge';

export interface KeyMomentsProps {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

export const KeyMoments: React.FC<KeyMomentsProps> = ({
  moves,
  currentPly,
  onSelectPly,
}) => {
  const keyMoves = moves.filter((m) => m.isKeyMoment);

  if (keyMoves.length === 0) {
    return (
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
        No major blunders or brilliancies detected in this game!
      </div>
    );
  }

  return (
    <div className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm text-slate-200">
          Key Moments ({keyMoves.length})
        </h3>
        <span className="text-[11px] text-slate-500">Tap to jump</span>
      </div>

      <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
        {keyMoves.map((m) => {
          const isActive = currentPly === m.ply;
          return (
            <button
              type="button"
              key={m.ply}
              onClick={() => onSelectPly(m.ply)}
              className={`w-full text-left p-2.5 rounded-xl border cursor-pointer transition-all ${
                isActive
                  ? 'bg-slate-800 border-emerald-500/60 shadow-md ring-1 ring-emerald-500/30'
                  : 'bg-slate-800/40 border-slate-700/50 hover:bg-slate-800/80 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-xs text-slate-100">
                    {m.moveNumber}.{m.turn === 'w' ? '' : '..'}{m.san}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    ({m.turn === 'w' ? 'White' : 'Black'})
                  </span>
                </div>
                <ClassificationBadge classification={m.classification} size="sm" showLabel={true} />
              </div>

              <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                {m.classificationReason}
              </p>

              {m.bestMoveSan && m.bestMoveUci && m.bestMoveUci !== m.uci && (
                <div className="mt-1.5 pt-1.5 border-t border-slate-700/40 text-[10px] text-slate-400 flex items-center justify-between">
                  <span>Engine recommendation:</span>
                  <span className="font-mono font-semibold text-emerald-400">{m.bestMoveSan}</span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
