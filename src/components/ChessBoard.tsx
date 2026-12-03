import React, { useEffect, useRef, useState } from 'react';
import { Chess, Square } from 'chess.js';
import { CLASSIFICATION_META } from '../analysis/classificationConfig';
import { MoveClassification } from '../analysis/types';
import { ClassificationIcon } from './ClassificationBadge';

// "Cburnett" piece set by Colin M.L. Burnett (GPLv2+), as used by Lichess and Wikipedia.
import bB from '../assets/pieces/bB.svg';
import bK from '../assets/pieces/bK.svg';
import bN from '../assets/pieces/bN.svg';
import bP from '../assets/pieces/bP.svg';
import bQ from '../assets/pieces/bQ.svg';
import bR from '../assets/pieces/bR.svg';
import wB from '../assets/pieces/wB.svg';
import wK from '../assets/pieces/wK.svg';
import wN from '../assets/pieces/wN.svg';
import wP from '../assets/pieces/wP.svg';
import wQ from '../assets/pieces/wQ.svg';
import wR from '../assets/pieces/wR.svg';

export interface ChessBoardProps {
  fen: string;
  orientation?: 'white' | 'black';
  lastMove?: { from: string; to: string } | null;
  /** Classification of the last move, shown as a marker on its destination square. */
  lastMoveClassification?: MoveClassification;
  /** FEN before the last move; when the board steps forward from it, the move is animated. */
  previousFen?: string;
  bestMoveUci?: string;
  showBestMoveArrow?: boolean;
  onMoveClick?: (from: string, to: string) => void;
  onSwipeNext?: () => void;
  onSwipePrev?: () => void;
}

const PIECE_IMAGES: Record<string, string> = {
  P: wP, N: wN, B: wB, R: wR, Q: wQ, K: wK,
  p: bP, n: bN, b: bB, r: bR, q: bQ, k: bK,
};

const PIECE_NAMES: Record<string, string> = {
  p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king',
};

// Classic green board palette
const LIGHT_SQUARE = '#ebecd0';
const DARK_SQUARE = '#739552';
const HIGHLIGHT = 'rgba(255, 255, 51, 0.5)';
const SELECTED = 'rgba(255, 255, 51, 0.65)';

function parseBoard(fen: string): Record<string, string> {
  const layout: Record<string, string> = {};
  const rows = fen.split(' ')[0].split('/');
  for (let r = 0; r < 8; r++) {
    const rank = 8 - r;
    let fileIdx = 0;
    for (const ch of rows[r] || '') {
      if (/\d/.test(ch)) {
        fileIdx += parseInt(ch, 10);
      } else {
        layout[`${String.fromCharCode(97 + fileIdx)}${rank}`] = ch;
        fileIdx++;
      }
    }
  }
  return layout;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  orientation = 'white',
  lastMove,
  lastMoveClassification,
  previousFen,
  bestMoveUci,
  showBestMoveArrow = false,
  onMoveClick,
  onSwipeNext,
  onSwipePrev,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<{ to: string; isCapture: boolean }[]>([]);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  // Animate only when stepping forward exactly one move (not on jumps or going back).
  // Decided once per position, so later re-renders of the same position keep the animation.
  const animation = useRef<{ fen: string; animate: boolean }>({ fen: '', animate: false });
  if (animation.current.fen !== fen) {
    animation.current = {
      fen,
      animate: !!lastMove && !!previousFen && animation.current.fen === previousFen,
    };
  }
  const shouldAnimate = animation.current.animate;

  useEffect(() => {
    // Clear any piece selection when the displayed position changes.
    setSelectedSquare(null);
    setLegalTargets([]);
  }, [fen]);

  const files = orientation === 'white' ? ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] : ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'];
  const ranks = orientation === 'white' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const boardLayout = parseBoard(fen);

  const squareIndex = (sq: string) => ({
    col: files.indexOf(sq[0]),
    row: ranks.indexOf(parseInt(sq[1], 10)),
  });

  // Handle square tap/click: shows legal moves for the tapped piece
  const handleSquareClick = (sq: string) => {
    if (selectedSquare) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
        setLegalTargets([]);
        return;
      }
      if (legalTargets.some((t) => t.to === sq)) {
        onMoveClick?.(selectedSquare, sq);
        setSelectedSquare(null);
        setLegalTargets([]);
        return;
      }
    }

    if (boardLayout[sq]) {
      try {
        const moves = new Chess(fen).moves({ square: sq as Square, verbose: true });
        setSelectedSquare(sq as Square);
        setLegalTargets(moves.map((m) => ({ to: m.to, isCapture: !!m.captured })));
      } catch {
        setSelectedSquare(null);
        setLegalTargets([]);
      }
    } else {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  };

  // Touch swipe support for mobile (horizontal swipes only, so vertical scrolling still works)
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx > 0) onSwipePrev?.();
    else onSwipeNext?.();
  };

  // Best-move arrow geometry (board is a 100x100 viewBox, 12.5 per square)
  let arrow: { x1: number; y1: number; x2: number; y2: number } | null = null;
  if (showBestMoveArrow && bestMoveUci && bestMoveUci.length >= 4) {
    const from = squareIndex(bestMoveUci.slice(0, 2));
    const to = squareIndex(bestMoveUci.slice(2, 4));
    if (from.col >= 0 && from.row >= 0 && to.col >= 0 && to.row >= 0) {
      const cx = (c: number) => c * 12.5 + 6.25;
      const x1 = cx(from.col);
      const y1 = cx(from.row);
      const x2 = cx(to.col);
      const y2 = cx(to.row);
      // Stop the shaft short so the arrowhead tip lands in the middle of the target square.
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const shorten = 3.2;
      arrow = { x1, y1, x2: x2 - ((x2 - x1) / len) * shorten, y2: y2 - ((y2 - y1) / len) * shorten };
    }
  }

  // Slide offset for the moved piece, in units of its own size (= one square)
  let slide: { dx: number; dy: number } | null = null;
  if (shouldAnimate && lastMove) {
    const from = squareIndex(lastMove.from);
    const to = squareIndex(lastMove.to);
    slide = { dx: (from.col - to.col) * 100, dy: (from.row - to.row) * 100 };
  }

  const markerMeta = lastMoveClassification ? CLASSIFICATION_META[lastMoveClassification] : null;

  return (
    <div
      className="relative w-full aspect-square mx-auto select-none rounded-md overflow-hidden shadow-2xl"
      style={{ backgroundColor: DARK_SQUARE }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {ranks.map((rank, rIdx) =>
          files.map((file, fIdx) => {
            const sq = `${file}${rank}`;
            const isLight = (rIdx + fIdx) % 2 === 0;
            const piece = boardLayout[sq];
            const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
            const isMoveTarget = lastMove?.to === sq;
            const isSelected = selectedSquare === sq;
            const targetInfo = legalTargets.find((t) => t.to === sq);
            const coordColor = isLight ? DARK_SQUARE : LIGHT_SQUARE;
            const isSliding = isMoveTarget && slide && piece;

            return (
              <div
                key={sq}
                onClick={() => handleSquareClick(sq)}
                style={{
                  backgroundColor: isLight ? LIGHT_SQUARE : DARK_SQUARE,
                  // The square with the arriving piece (or the marker) must paint above its neighbours.
                  zIndex: isMoveTarget ? 3 : undefined,
                }}
                className="relative cursor-pointer"
                data-square={sq}
                aria-label={piece ? `${sq} ${piece === piece.toUpperCase() ? 'white' : 'black'} ${PIECE_NAMES[piece.toLowerCase()]}` : sq}
              >
                {/* Last-move / selection highlight */}
                {(isLastMove || isSelected) && (
                  <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: isSelected ? SELECTED : HIGHLIGHT }} />
                )}

                {/* Coordinates: ranks on the left edge, files on the bottom edge */}
                {fIdx === 0 && (
                  <span
                    style={{ color: coordColor }}
                    className="absolute top-[3%] left-[5%] font-bold text-[clamp(8px,2.2vw,13px)] leading-none pointer-events-none"
                  >
                    {rank}
                  </span>
                )}
                {rIdx === 7 && (
                  <span
                    style={{ color: coordColor }}
                    className="absolute bottom-[3%] right-[6%] font-bold text-[clamp(8px,2.2vw,13px)] leading-none pointer-events-none"
                  >
                    {file}
                  </span>
                )}

                {piece && (
                  <img
                    // Re-mount on each new position so the slide animation restarts.
                    key={isSliding ? `slide-${fen}` : 'static'}
                    src={PIECE_IMAGES[piece]}
                    alt=""
                    draggable={false}
                    className={`absolute inset-0 w-full h-full pointer-events-none ${isSliding ? 'piece-slide' : ''}`}
                    style={
                      isSliding && slide
                        ? ({ '--slide-x': `${slide.dx}%`, '--slide-y': `${slide.dy}%` } as React.CSSProperties)
                        : undefined
                    }
                  />
                )}

                {/* Legal move hints */}
                {targetInfo && !piece && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-[32%] h-[32%] rounded-full bg-black/15" />
                  </div>
                )}
                {targetInfo && piece && (
                  <div className="absolute inset-0 rounded-full border-[6px] sm:border-[7px] border-black/15 pointer-events-none" />
                )}

                {/* Move quality marker (top-right corner of the destination square) */}
                {isMoveTarget && markerMeta && lastMoveClassification && (
                  <span
                    key={`marker-${fen}`}
                    className="move-marker absolute w-[44%] h-[44%] rounded-full flex items-center justify-center text-white shadow-md ring-2 ring-white/90 pointer-events-none z-10"
                    style={{
                      backgroundColor: markerMeta.color,
                      // Overhang the corner like chess.com, except at the board edge where it would be clipped.
                      top: rIdx === 0 ? '2%' : '-14%',
                      right: fIdx === 7 ? '2%' : '-14%',
                    }}
                    title={markerMeta.label}
                  >
                    <ClassificationIcon classification={lastMoveClassification} className="w-[62%] h-[62%]" />
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Best move arrow */}
      {arrow && (
        <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none z-20">
          <defs>
            <marker id="best-arrow-head" markerWidth="3" markerHeight="3" refX="0.6" refY="1.5" orient="auto" markerUnits="strokeWidth">
              <polygon points="0 0, 3 1.5, 0 3" fill="rgba(255, 170, 0, 0.85)" />
            </marker>
          </defs>
          <line
            x1={arrow.x1}
            y1={arrow.y1}
            x2={arrow.x2}
            y2={arrow.y2}
            stroke="rgba(255, 170, 0, 0.85)"
            strokeWidth="2.4"
            markerEnd="url(#best-arrow-head)"
          />
        </svg>
      )}
    </div>
  );
};
