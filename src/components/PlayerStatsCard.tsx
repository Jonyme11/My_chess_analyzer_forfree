import React from 'react';
import { CLASSIFICATION_META } from '../analysis/classificationConfig';
import { GameReviewResult, MoveClassification } from '../analysis/types';
import { ClassificationBadge } from './ClassificationBadge';

export interface PlayerStatsCardProps {
  review: GameReviewResult;
}

export const PlayerStatsCard: React.FC<PlayerStatsCardProps> = ({ review }) => {
  const { white, black, headers } = review;

  const classificationOrder: MoveClassification[] = [
    'brilliant',
    'great',
    'best',
    'excellent',
    'good',
    'book',
    'inaccuracy',
    'mistake',
    'miss',
    'blunder',
  ];

  return (
    <div className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-4">
      {/* Player Header & Accuracy Face-off */}
      <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-800">
        {/* White Player */}
        <div className="flex flex-col p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-3.5 h-3.5 rounded-full bg-[#f8fafc] border border-slate-500 shadow-xs" />
            <span className="font-semibold text-sm text-slate-100 truncate" title={headers.White}>
              {headers.White}
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-black text-emerald-500 font-mono">
              {white.accuracy.toFixed(1)}%
            </span>
            <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">
              Accuracy
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 mt-2 pt-2 border-t border-slate-700/40">
            <span>Est. Rating:</span>
            <span className="font-bold text-slate-200 font-mono">~{white.estimatedRating}</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mt-0.5">
            <span>Avg Centipawn Loss:</span>
            <span className="font-mono text-slate-300">{white.acpl}</span>
          </div>
        </div>

        {/* Black Player */}
        <div className="flex flex-col p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-3.5 h-3.5 rounded-full bg-[#18181b] border border-slate-600 shadow-xs" />
            <span className="font-semibold text-sm text-slate-100 truncate" title={headers.Black}>
              {headers.Black}
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-black text-emerald-500 font-mono">
              {black.accuracy.toFixed(1)}%
            </span>
            <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">
              Accuracy
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 mt-2 pt-2 border-t border-slate-700/40">
            <span>Est. Rating:</span>
            <span className="font-bold text-slate-200 font-mono">~{black.estimatedRating}</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mt-0.5">
            <span>Avg Centipawn Loss:</span>
            <span className="font-mono text-slate-300">{black.acpl}</span>
          </div>
        </div>
      </div>

      <div className="text-[10px] text-slate-500 italic text-center">
        * Performance rating is a rough estimate derived from accuracy & ACPL, not an official FIDE/USCF rating.
      </div>

      {/* Classification Counts Breakdown Table */}
      <div className="space-y-1">
        <div className="text-xs font-semibold text-slate-300 px-1 mb-2">Move Quality Breakdown</div>
        <div className="grid grid-cols-12 text-[11px] text-slate-400 font-medium px-2 py-1 bg-slate-800/40 rounded-lg">
          <div className="col-span-2 text-center font-bold text-slate-300">White</div>
          <div className="col-span-8 text-center">Classification</div>
          <div className="col-span-2 text-center font-bold text-slate-300">Black</div>
        </div>

        <div className="divide-y divide-slate-800/50">
          {classificationOrder.map((cls) => {
            const whiteCount = white.counts[cls] || 0;
            const blackCount = black.counts[cls] || 0;

            if (whiteCount === 0 && blackCount === 0) return null;

            return (
              <div
                key={cls}
                className="grid grid-cols-12 items-center px-2 py-1.5 hover:bg-slate-800/30 rounded-md transition-colors"
              >
                <div className="col-span-2 text-center font-mono font-bold text-slate-200 text-xs">
                  {whiteCount}
                </div>
                <div className="col-span-8 flex justify-center">
                  <ClassificationBadge classification={cls} size="sm" showLabel={true} />
                </div>
                <div className="col-span-2 text-center font-mono font-bold text-slate-200 text-xs">
                  {blackCount}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
