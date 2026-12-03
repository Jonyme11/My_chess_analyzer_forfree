import React, { useRef, useState } from 'react';
import { CLASSIFICATION_META } from '../analysis/classificationConfig';
import { formatEvaluation } from '../analysis/math';
import { AnalyzedMove, MoveClassification, PositionEvaluation } from '../analysis/types';

export interface EvalGraphProps {
  evaluations: PositionEvaluation[];
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

const MARKED: MoveClassification[] = ['brilliant', 'great', 'miss', 'mistake', 'blunder'];

export const EvalGraph: React.FC<EvalGraphProps> = ({ evaluations, moves, currentPly, onSelectPly }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (evaluations.length === 0) return null;

  const totalPoints = evaluations.length;
  const svgWidth = 600;
  const svgHeight = 120;

  const getX = (index: number) => (totalPoints <= 1 ? 0 : (index / (totalPoints - 1)) * svgWidth);
  // win% (0..100) -> y; 100% White = top
  const getY = (winProb: number) => ((100 - Math.max(0, Math.min(100, winProb))) / 100) * svgHeight;

  const midY = getY(50);
  const linePath = evaluations
    .map((e, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(2)} ${getY(e.winProbabilityWhite).toFixed(2)}`)
    .join(' ');
  // White's share is the area under the curve (from the curve down to the bottom edge).
  const whiteAreaPath = `${linePath} L ${getX(totalPoints - 1)} ${svgHeight} L 0 ${svgHeight} Z`;

  const plyFromPointer = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(ratio * (totalPoints - 1));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDragging.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onSelectPly(plyFromPointer(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ply = plyFromPointer(e.clientX);
    if (isDragging.current) {
      if (ply !== currentPly) onSelectPly(ply);
    } else if (e.pointerType === 'mouse') {
      setHoverIndex(ply);
    }
  };

  const endDrag = () => {
    isDragging.current = false;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      onSelectPly(Math.max(0, currentPly - 1));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      onSelectPly(Math.min(totalPoints - 1, currentPly + 1));
    }
  };

  const activeX = getX(currentPly);
  const activeY = getY(evaluations[currentPly]?.winProbabilityWhite ?? 50);

  const shownPly = hoverIndex !== null ? hoverIndex : currentPly;
  const shownMove = shownPly > 0 ? moves[shownPly - 1] : null;
  const shownEval = evaluations[shownPly];
  const totalMoves = moves.length > 0 ? moves[moves.length - 1].moveNumber : 0;

  return (
    <div className="w-full select-none bg-slate-900 border border-slate-800 rounded-xl p-3 shadow-md">
      <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5 px-1 font-mono">
        <span className="font-semibold text-slate-300">Evaluation Graph</span>
        {shownEval && (
          <div className="flex items-center gap-1.5">
            {shownMove && (
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 font-sans font-medium text-[11px]">
                {shownMove.moveNumber}.{shownMove.turn === 'w' ? '' : '..'}
                {shownMove.san}
              </span>
            )}
            <span className="font-bold text-slate-200">{formatEvaluation(shownEval)}</span>
            <span className="text-[11px] text-slate-500">({Math.round(shownEval.winProbabilityWhite)}% W)</span>
          </div>
        )}
      </div>

      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Evaluation timeline"
        aria-valuemin={0}
        aria-valuemax={totalPoints - 1}
        aria-valuenow={currentPly}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => {
          setHoverIndex(null);
        }}
        onKeyDown={handleKeyDown}
        className="relative w-full h-24 cursor-pointer touch-none rounded-md overflow-hidden focus:outline-2 focus:outline-emerald-500"
      >
        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} preserveAspectRatio="none" className="w-full h-full block">
          {/* Black's share (background) and White's share (area under the curve) */}
          <rect x={0} y={0} width={svgWidth} height={svgHeight} fill="#27272a" />
          <path d={whiteAreaPath} fill="#e2e8f0" />

          {/* 50% line */}
          <line x1={0} y1={midY} x2={svgWidth} y2={midY} stroke="#64748b" strokeWidth="1" strokeDasharray="4,4" vectorEffect="non-scaling-stroke" />

          {/* Main curve */}
          <path d={linePath} fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />

          {/* Active move cursor */}
          <line x1={activeX} y1={0} x2={activeX} y2={svgHeight} stroke="#0ea5e9" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>

        {/* Markers are HTML so they stay round despite the non-uniform SVG scaling */}
        {moves.map((m) => {
          if (!MARKED.includes(m.classification)) return null;
          const left = (getX(m.ply) / svgWidth) * 100;
          const top = (getY(evaluations[m.ply]?.winProbabilityWhite ?? 50) / svgHeight) * 100;
          return (
            <span
              key={m.ply}
              className="absolute w-2 h-2 rounded-full border border-white -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{ left: `${left}%`, top: `${top}%`, backgroundColor: CLASSIFICATION_META[m.classification].color }}
            />
          );
        })}
        <span
          className="absolute w-2.5 h-2.5 rounded-full bg-sky-500 border-2 border-white -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{ left: `${(activeX / svgWidth) * 100}%`, top: `${(activeY / svgHeight) * 100}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1 font-mono">
        <span>Start</span>
        <span>Tap or drag to jump</span>
        <span>Move {totalMoves}</span>
      </div>
    </div>
  );
};
