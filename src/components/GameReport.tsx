import React from 'react';
import { CLASSIFICATION_META } from '../analysis/classificationConfig';
import { GameReviewResult, MoveClassification } from '../analysis/types';
import { ClassificationIcon } from './ClassificationBadge';

const ORDER: MoveClassification[] = [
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

interface GameReportProps {
  review: GameReviewResult;
  onStartReview: () => void;
  graph?: React.ReactNode;
}

const ScoreBox: React.FC<{ value: string; side: 'white' | 'black'; large?: boolean }> = ({ value, side, large }) => (
  <span
    className={`inline-flex justify-center min-w-[4.5rem] rounded-lg px-3 font-black tabular-nums ${
      large ? 'py-1.5 text-xl' : 'py-1 text-base'
    } ${side === 'white' ? 'bg-[#f2f2f0] text-[#1c1b19]' : 'bg-[#1c1b19] text-[#f2f2f0] ring-1 ring-white/10'}`}
  >
    {value}
  </span>
);

export const GameReport: React.FC<GameReportProps> = ({ review, onStartReview, graph }) => {
  const { white, black, headers } = review;

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
      <div className="px-4 pt-4 pb-3 text-center">
        <h2 className="text-lg font-black text-slate-50">Game Report</h2>
        <p className="text-xs text-slate-400 truncate">{review.openingName}</p>
      </div>

      {/* Players + accuracy */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2 px-4">
        {(['white', 'black'] as const).map((side, i) => {
          const name = side === 'white' ? headers.White : headers.Black;
          const elo = side === 'white' ? headers.WhiteElo : headers.BlackElo;
          return (
            <div key={side} className={`flex flex-col items-center gap-1 min-w-0 ${i === 1 ? 'col-start-3' : ''}`}>
              <span
                className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center text-2xl ${
                  side === 'white' ? 'bg-[#f2f2f0] border-stone-300 text-[#1c1b19]' : 'bg-[#1c1b19] border-stone-600 text-[#f2f2f0]'
                }`}
                aria-hidden
              >
                ♚
              </span>
              <span className="text-sm font-bold text-slate-50 truncate max-w-full" title={name}>
                {name}
              </span>
              {elo && <span className="text-xs text-slate-400 -mt-1">({elo})</span>}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3">
        <div className="flex justify-center">
          <ScoreBox value={white.accuracy.toFixed(1)} side="white" large />
        </div>
        <span className="text-xs font-semibold text-slate-400 w-24 text-center">Accuracy</span>
        <div className="flex justify-center">
          <ScoreBox value={black.accuracy.toFixed(1)} side="black" large />
        </div>
      </div>

      {graph && <div className="px-3 pb-2">{graph}</div>}

      {/* Move quality counts */}
      <div className="px-4 py-2 border-t border-slate-800">
        {ORDER.map((cls) => {
          const meta = CLASSIFICATION_META[cls];
          const w = white.counts[cls] || 0;
          const b = black.counts[cls] || 0;
          return (
            <div key={cls} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1.5">
              <span className="text-center text-base font-black tabular-nums" style={{ color: w ? meta.color : undefined }}>
                <span className={w ? '' : 'text-slate-600'}>{w}</span>
              </span>
              <span className="w-32 flex items-center gap-2 text-sm font-semibold text-slate-200">
                <ClassificationIcon classification={cls} className="w-6 h-6" />
                {meta.label}
              </span>
              <span className="text-center text-base font-black tabular-nums" style={{ color: b ? meta.color : undefined }}>
                <span className={b ? '' : 'text-slate-600'}>{b}</span>
              </span>
            </div>
          );
        })}
      </div>

      {/* Game rating */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3 border-t border-slate-800">
        <div className="flex justify-center">
          <ScoreBox value={String(white.estimatedRating)} side="white" />
        </div>
        <span className="text-xs font-semibold text-slate-400 w-24 text-center">Game rating</span>
        <div className="flex justify-center">
          <ScoreBox value={String(black.estimatedRating)} side="black" />
        </div>
      </div>
      <p className="px-4 -mt-1 pb-3 text-[11px] text-slate-500 text-center">
        How well each side played in this one game. A rough estimate, not an official rating.
      </p>

      <div className="p-4 pt-0">
        <button
          onClick={onStartReview}
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-base shadow-md cursor-pointer transition-colors"
        >
          Start review
        </button>
      </div>
    </div>
  );
};
