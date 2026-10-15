import React, { useRef, useState } from 'react';
import { CLASSIFICATION_META } from '../analysis/classificationConfig';
import { AnalyzedMove, PositionEvaluation } from '../analysis/types';

export interface EvalGraphProps {
  evaluations: PositionEvaluation[];
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

export const EvalGraph: React.FC<EvalGraphProps> = ({
  evaluations,
  moves,
  currentPly,
  onSelectPly,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (evaluations.length === 0) return null;

  const totalPoints = evaluations.length;
  const svgWidth = 600;
  const svgHeight = 120;
  const paddingX = 10;
  const paddingY = 10;
  const graphWidth = svgWidth - paddingX * 2;
  const graphHeight = svgHeight - paddingY * 2;

  // Convert ply index to X coordinate
  const getX = (index: number) => {
    if (totalPoints <= 1) return paddingX;
    return paddingX + (index / (totalPoints - 1)) * graphWidth;
  };

  // Convert win% (0 to 100) to Y coordinate (0% = bottom, 100% = top)
  const getY = (winProb: number) => {
    const clamped = Math.max(0, Math.min(100, winProb));
    return paddingY + ((100 - clamped) / 100) * graphHeight;
  };

  const midY = getY(50); // 50% win probability line

  // Build SVG path
  const points = evaluations.map((e, idx) => ({
    x: getX(idx),
    y: getY(e.winProbabilityWhite),
    eval: e,
  }));

  const pathD = points.reduce((acc, pt, idx) => {
    return idx === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`;
  }, '');

  // White advantage area (between curve and midY, where y < midY)
  const whiteAreaD = `${pathD} L ${getX(totalPoints - 1)} ${midY} L ${getX(0)} ${midY} Z`;

  // Pointer interaction
  const handlePointerAction = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    const targetPly = Math.round(ratio * (totalPoints - 1));
    onSelectPly(targetPly);
  };

  const activeX = getX(currentPly);
  const activeY = getY(evaluations[currentPly]?.winProbabilityWhite ?? 50);

  const hoverPly = hoverIndex !== null ? hoverIndex : currentPly;
  const currentMove = hoverPly > 0 ? moves[hoverPly - 1] : null;
  const currentEval = evaluations[hoverPly];

  return (
    <div className="w-full select-none bg-slate-900 border border-slate-800 rounded-xl p-3 shadow-md">
      <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5 px-1 font-mono">
        <span className="font-semibold text-slate-300">Evaluation Graph</span>
        {currentEval && (
          <div className="flex items-center gap-1.5">
            {currentMove && (
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 font-sans font-medium text-[11px]">
                {Math.floor((hoverPly - 1) / 2) + 1}.{hoverPly % 2 === 1 ? '' : '..'}{currentMove.san}
              </span>
            )}
            <span className="font-bold text-slate-200">
              {currentEval.mate !== undefined
                ? `M${Math.abs(currentEval.mate)}`
                : `${(currentEval.scoreNormalizedWhite / 100 >= 0 ? '+' : '') + (currentEval.scoreNormalizedWhite / 100).toFixed(1)}`}
            </span>
            <span className="text-[11px] text-slate-500">
              ({Math.round(currentEval.winProbabilityWhite)}% W)
            </span>
          </div>
        )}
      </div>

      <div
        ref={containerRef}
        onPointerDown={handlePointerAction}
        onPointerMove={(e) => {
          if (!containerRef.current) return;
          const rect = containerRef.current.getBoundingClientRect();
          const clickX = e.clientX - rect.left;
          const ratio = Math.max(0, Math.min(1, clickX / rect.width));
          setHoverIndex(Math.round(ratio * (totalPoints - 1)));
        }}
        onPointerLeave={() => setHoverIndex(null)}
        className="relative w-full h-24 cursor-pointer touch-none"
      >
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          preserveAspectRatio="none"
          className="w-full h-full overflow-visible"
        >
          <defs>
            {/* White advantage gradient */}
            <linearGradient id="whiteAdvGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#10b981" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#10b981" stop-opacity="0.05" />
            </linearGradient>
            {/* Black advantage gradient */}
            <linearGradient id="blackAdvGradient" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.35" />
              <stop offset="100%" stop-color="#3b82f6" stop-opacity="0.05" />
            </linearGradient>
          </defs>

          {/* Background grid */}
          <rect x={paddingX} y={paddingY} width={graphWidth} height={graphHeight} fill="#0b1120" rx="6" />

          {/* 50% Win Even-Line */}
          <line
            x1={paddingX}
            y1={midY}
            x2={svgWidth - paddingX}
            y2={midY}
            stroke="#334155"
            strokeWidth="1"
            strokeDasharray="4,4"
          />

          {/* Area Fill */}
          <path d={whiteAreaD} fill="url(#whiteAdvGradient)" />

          {/* Main Curve Line */}
          <path
            d={pathD}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Key Moment Markers on Graph */}
          {moves.map((m, i) => {
            const plyIdx = i + 1;
            const x = getX(plyIdx);
            const y = getY(evaluations[plyIdx]?.winProbabilityWhite ?? 50);

            if (m.classification === 'brilliant') {
              return (
                <polygon
                  key={plyIdx}
                  points={`${x},${y - 5} ${x + 4},${y} ${x},${y + 5} ${x - 4},${y}`}
                  fill="#06b6d4"
                  stroke="#ffffff"
                  strokeWidth="1"
                />
              );
            }
            if (m.classification === 'blunder') {
              return (
                <circle
                  key={plyIdx}
                  cx={x}
                  cy={y}
                  r="3.5"
                  fill="#ef4444"
                  stroke="#ffffff"
                  strokeWidth="1"
                />
              );
            }
            if (m.classification === 'miss') {
              return (
                <circle
                  key={plyIdx}
                  cx={x}
                  cy={y}
                  r="3.5"
                  fill="#ec4899"
                  stroke="#ffffff"
                  strokeWidth="1"
                />
              );
            }
            if (m.classification === 'great') {
              return (
                <circle
                  key={plyIdx}
                  cx={x}
                  cy={y}
                  r="3"
                  fill="#0ea5e9"
                  stroke="#ffffff"
                  strokeWidth="1"
                />
              );
            }
            return null;
          })}

          {/* Active Move Cursor Line */}
          <line
            x1={activeX}
            y1={paddingY}
            x2={activeX}
            y2={svgHeight - paddingY}
            stroke="#38bdf8"
            strokeWidth="2"
          />
          <circle
            cx={activeX}
            cy={activeY}
            r="4.5"
            fill="#38bdf8"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1 font-mono">
        <span>Start</span>
        <span>Tap timeline to jump</span>
        <span>Move {Math.ceil(totalPoints / 2)}</span>
      </div>
    </div>
  );
};
