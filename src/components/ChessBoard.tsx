import React, { useEffect, useRef, useState } from 'react';
import { Chess, Square } from 'chess.js';

export interface ChessBoardProps {
  fen: string;
  orientation?: 'white' | 'black';
  lastMove?: { from: string; to: string } | null;
  bestMoveUci?: string;
  showBestMoveArrow?: boolean;
  onMoveClick?: (from: string, to: string) => void;
  onSwipeNext?: () => void;
  onSwipePrev?: () => void;
}

// Open-source high-contrast Staunton SVG vector pieces (CC BY-SA 3.0 / Public Domain)
const PIECE_SVGS: Record<string, React.ReactNode> = {
  // White pieces (cream/white with deep slate stroke and crisp detail)
  P: (
    <g className="piece-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
      <path
        d="M22 9c-2.4 0-4.3 1.9-4.3 4.2 0 .9.3 1.8.8 2.5C17 17 15.5 19.2 15.5 21.8c0 2.2 1 4.1 2.6 5.4-3.2 1.1-7.9 6-7.9 14.3h23.6c0-8.3-4.7-13.2-7.9-14.3 1.6-1.3 2.6-3.2 2.6-5.4 0-2.6-1.5-4.8-3-6.1.5-.7.8-1.6.8-2.5 0-2.3-1.9-4.2-4.3-4.2z"
        fill="#ffffff"
        stroke="#1e293b"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M12.5 40.5h19" stroke="#ffffff" strokeWidth="1.6" />
    </g>
  ),
  N: (
    <g className="piece-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
      <path
        d="M22 9.5c-3.8 0-6.5 2.7-6.5 6.5 0 1.6.5 3.2 1.6 4.8L13.5 26.8c-1.1 2.2-2.2 3.3-2.2 5.5 0 2.2 1.1 3.3 3.3 3.3h2.2l-1.1 5.5h18.5l-.5-3.8c2.2-.5 4.9-2.7 6-6 1.6-4.9 1.1-10.9-3.3-14.7-2.7-2.2-6-3.3-9.8-3.3z"
        fill="#ffffff"
        stroke="#1e293b"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="16" r="1.5" fill="#1e293b" />
      <path d="M14.5 40.5h17.5" stroke="#1e293b" strokeWidth="1.5" />
    </g>
  ),
  B: (
    <g className="piece-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
      <path
        d="M22 7.5c-3.3 0-5.5 3.3-5.5 6.6 0 2.2 1.6 4.4 3.3 5.5-2.2 1.6-4.4 4.9-4.4 8.8 0 3.3 2.2 6 5.5 7.7l-2.2 5.5h13.2l-2.2-5.5c3.3-1.7 5.5-4.4 5.5-7.7 0-3.9-2.2-7.2-4.4-8.8 1.7-1.1 3.3-3.3 3.3-5.5 0-3.3-2.2-6.6-5.5-6.6z"
        fill="#ffffff"
        stroke="#1e293b"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="6.5" r="1.6" fill="#ffffff" stroke="#1e293b" strokeWidth="1.3" />
      <path d="M18.5 18.5l7 4.5M25.5 18.5l-7 4.5M14.5 40.5h15" stroke="#1e293b" strokeWidth="1.4" />
    </g>
  ),
  R: (
    <g className="piece-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
      <path
        d="M12 37l2.2-17.6h15.4L32 37H12zM11.5 17.5l1.6-4.4h4.4l1.1 3.3h3.3l1.1-3.3h4.4l1.6 4.4H11.5z"
        fill="#ffffff"
        stroke="#1e293b"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M9.5 38h25v3.5H9.5z" fill="#ffffff" stroke="#1e293b" strokeWidth="1.6" />
    </g>
  ),
  Q: (
    <g className="piece-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
      <path
        d="M10.5 15.5l3.3 14.3h16.4l3.3-14.3-6 6.6-6-9.9-6 9.9L10.5 15.5z"
        fill="#ffffff"
        stroke="#1e293b"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11.5 34h21v4.5h-21zM9.5 39.5h25v2.5H9.5z" fill="#ffffff" stroke="#1e293b" strokeWidth="1.6" />
      <circle cx="10.5" cy="14.5" r="1.6" fill="#ffffff" stroke="#1e293b" strokeWidth="1.3" />
      <circle cx="16.5" cy="11.5" r="1.6" fill="#ffffff" stroke="#1e293b" strokeWidth="1.3" />
      <circle cx="22" cy="10.5" r="1.6" fill="#ffffff" stroke="#1e293b" strokeWidth="1.3" />
      <circle cx="27.5" cy="11.5" r="1.6" fill="#ffffff" stroke="#1e293b" strokeWidth="1.3" />
      <circle cx="33.5" cy="14.5" r="1.6" fill="#ffffff" stroke="#1e293b" strokeWidth="1.3" />
    </g>
  ),
  K: (
    <g className="piece-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
      <path d="M22 5.5v6.5M18.5 8.8h7" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M13.5 17.5c0 4.4 2.2 8.8 4.4 10.5-2.2 1.7-4.4 4.4-4.4 8.3h17c0-3.9-2.2-6.6-4.4-8.3 2.2-1.7 4.4-6.1 4.4-10.5 0-4.4-3.9-6.6-8.5-6.6s-8.5 2.2-8.5 6.6z"
        fill="#ffffff"
        stroke="#1e293b"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11.5 37.5h21v3.5h-21z" fill="#ffffff" stroke="#1e293b" strokeWidth="1.6" />
    </g>
  ),

  // Black pieces (charcoal slate with crisp light ivory stroke)
  p: (
    <g className="piece-black drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]">
      <path
        d="M22 9c-2.4 0-4.3 1.9-4.3 4.2 0 .9.3 1.8.8 2.5C17 17 15.5 19.2 15.5 21.8c0 2.2 1 4.1 2.6 5.4-3.2 1.1-7.9 6-7.9 14.3h23.6c0-8.3-4.7-13.2-7.9-14.3 1.6-1.3 2.6-3.2 2.6-5.4 0-2.6-1.5-4.8-3-6.1.5-.7.8-1.6.8-2.5 0-2.3-1.9-4.2-4.3-4.2z"
        fill="#262626"
        stroke="#f1f5f9"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  ),
  n: (
    <g className="piece-black drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]">
      <path
        d="M22 9.5c-3.8 0-6.5 2.7-6.5 6.5 0 1.6.5 3.2 1.6 4.8L13.5 26.8c-1.1 2.2-2.2 3.3-2.2 5.5 0 2.2 1.1 3.3 3.3 3.3h2.2l-1.1 5.5h18.5l-.5-3.8c2.2-.5 4.9-2.7 6-6 1.6-4.9 1.1-10.9-3.3-14.7-2.7-2.2-6-3.3-9.8-3.3z"
        fill="#262626"
        stroke="#f1f5f9"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="16" r="1.5" fill="#f1f5f9" />
      <path d="M14.5 40.5h17.5" stroke="#f1f5f9" strokeWidth="1.5" />
    </g>
  ),
  b: (
    <g className="piece-black drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]">
      <path
        d="M22 7.5c-3.3 0-5.5 3.3-5.5 6.6 0 2.2 1.6 4.4 3.3 5.5-2.2 1.6-4.4 4.9-4.4 8.8 0 3.3 2.2 6 5.5 7.7l-2.2 5.5h13.2l-2.2-5.5c3.3-1.7 5.5-4.4 5.5-7.7 0-3.9-2.2-7.2-4.4-8.8 1.7-1.1 3.3-3.3 3.3-5.5 0-3.3-2.2-6.6-5.5-6.6z"
        fill="#262626"
        stroke="#f1f5f9"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="6.5" r="1.6" fill="#262626" stroke="#f1f5f9" strokeWidth="1.3" />
      <path d="M18.5 18.5l7 4.5M25.5 18.5l-7 4.5M14.5 40.5h15" stroke="#f1f5f9" strokeWidth="1.4" />
    </g>
  ),
  r: (
    <g className="piece-black drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]">
      <path
        d="M12 37l2.2-17.6h15.4L32 37H12zM11.5 17.5l1.6-4.4h4.4l1.1 3.3h3.3l1.1-3.3h4.4l1.6 4.4H11.5z"
        fill="#262626"
        stroke="#f1f5f9"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M9.5 38h25v3.5H9.5z" fill="#262626" stroke="#f1f5f9" strokeWidth="1.6" />
    </g>
  ),
  q: (
    <g className="piece-black drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]">
      <path
        d="M10.5 15.5l3.3 14.3h16.4l3.3-14.3-6 6.6-6-9.9-6 9.9L10.5 15.5z"
        fill="#262626"
        stroke="#f1f5f9"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11.5 34h21v4.5h-21zM9.5 39.5h25v2.5H9.5z" fill="#262626" stroke="#f1f5f9" strokeWidth="1.6" />
      <circle cx="10.5" cy="14.5" r="1.6" fill="#262626" stroke="#f1f5f9" strokeWidth="1.3" />
      <circle cx="16.5" cy="11.5" r="1.6" fill="#262626" stroke="#f1f5f9" strokeWidth="1.3" />
      <circle cx="22" cy="10.5" r="1.6" fill="#262626" stroke="#f1f5f9" strokeWidth="1.3" />
      <circle cx="27.5" cy="11.5" r="1.6" fill="#262626" stroke="#f1f5f9" strokeWidth="1.3" />
      <circle cx="33.5" cy="14.5" r="1.6" fill="#262626" stroke="#f1f5f9" strokeWidth="1.3" />
    </g>
  ),
  k: (
    <g className="piece-black drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]">
      <path d="M22 5.5v6.5M18.5 8.8h7" stroke="#f1f5f9" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M13.5 17.5c0 4.4 2.2 8.8 4.4 10.5-2.2 1.7-4.4 4.4-4.4 8.3h17c0-3.9-2.2-6.6-4.4-8.3 2.2-1.7 4.4-6.1 4.4-10.5 0-4.4-3.9-6.6-8.5-6.6s-8.5 2.2-8.5 6.6z"
        fill="#262626"
        stroke="#f1f5f9"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11.5 37.5h21v3.5h-21z" fill="#262626" stroke="#f1f5f9" strokeWidth="1.6" />
    </g>
  ),
};

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  orientation = 'white',
  lastMove,
  bestMoveUci,
  showBestMoveArrow = false,
  onMoveClick,
  onSwipeNext,
  onSwipePrev,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<{ to: string; isCapture: boolean }[]>([]);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Clear any piece selection when the displayed position changes.
  useEffect(() => {
    setSelectedSquare(null);
    setLegalTargets([]);
  }, [fen]);

  const files = orientation === 'white' ? ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] : ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'];
  const ranks = orientation === 'white' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];

  // Parse FEN into 8x8 grid
  const boardLayout: Record<string, string> = {};
  const [boardFen] = fen.split(' ');
  const fenRows = boardFen.split('/');

  for (let r = 0; r < 8; r++) {
    const rankNum = 8 - r;
    const rowStr = fenRows[r];
    let fileIdx = 0;
    for (const char of rowStr) {
      if (/\d/.test(char)) {
        fileIdx += parseInt(char, 10);
      } else {
        const fileLetter = String.fromCharCode('a'.charCodeAt(0) + fileIdx);
        boardLayout[`${fileLetter}${rankNum}`] = char;
        fileIdx++;
      }
    }
  }

  // Handle square tap/click for interactive exploration
  const handleSquareClick = (sq: string) => {
    if (selectedSquare) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
        setLegalTargets([]);
        return;
      }

      const isTarget = legalTargets.some((t) => t.to === sq);
      if (isTarget) {
        onMoveClick?.(selectedSquare, sq);
        setSelectedSquare(null);
        setLegalTargets([]);
        return;
      }
    }

    const piece = boardLayout[sq];
    if (piece) {
      try {
        const chess = new Chess(fen);
        const moves = chess.moves({ square: sq as Square, verbose: true });
        setSelectedSquare(sq as Square);
        setLegalTargets(
          moves.map((m) => ({
            to: m.to,
            isCapture: !!m.captured,
          }))
        );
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

  // Compute SVG arrow coordinates for best move
  let arrowCoordinates: { x1: number; y1: number; x2: number; y2: number } | null = null;
  if (showBestMoveArrow && bestMoveUci && bestMoveUci.length >= 4) {
    const fromFile = bestMoveUci[0];
    const fromRank = parseInt(bestMoveUci[1], 10);
    const toFile = bestMoveUci[2];
    const toRank = parseInt(bestMoveUci[3], 10);

    const getCoord = (file: string, rank: number) => {
      const fileIndex = files.indexOf(file);
      const rankIndex = ranks.indexOf(rank);
      if (fileIndex === -1 || rankIndex === -1) return null;
      return {
        x: fileIndex * 12.5 + 6.25,
        y: rankIndex * 12.5 + 6.25,
      };
    };

    const fromCoord = getCoord(fromFile, fromRank);
    const toCoord = getCoord(toFile, toRank);
    if (fromCoord && toCoord) {
      arrowCoordinates = {
        x1: fromCoord.x,
        y1: fromCoord.y,
        x2: toCoord.x,
        y2: toCoord.y,
      };
    }
  }

  // Classic polished Green & Cream palette (Original hex values)
  // Light: #ebecd0 (warm cream ivory)
  // Dark:  #779952 (classic forest sage green)
  // Last Move: #baca44 (warm lime chartreuse tint)
  // Selected:  #f7e059 (sun gold tint)

  return (
    <div
      className="relative w-full aspect-square mx-auto select-none rounded-xl overflow-hidden shadow-2xl bg-[#779952]"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {ranks.map((rank, rIdx) =>
          files.map((file, fIdx) => {
            const sq = `${file}${rank}`;
            const isLight = (rIdx + fIdx) % 2 === 0;
            const piece = boardLayout[sq];
            const isLastMoveFrom = lastMove?.from === sq;
            const isLastMoveTo = lastMove?.to === sq;
            const isSelected = selectedSquare === sq;
            const targetInfo = legalTargets.find((t) => t.to === sq);

            // Base square colors
            let bgHex = isLight ? '#ebecd0' : '#779952';

            // Highlights
            if (isLastMoveFrom || isLastMoveTo) {
              bgHex = isLight ? '#ced882' : '#9bb040';
            }

            if (isSelected) {
              bgHex = isLight ? '#f9e776' : '#c8b634';
            }

            // Alternating contrast color for coordinates inside corner squares
            const coordColor = isLight ? '#779952' : '#ebecd0';

            return (
              <div
                key={sq}
                onClick={() => handleSquareClick(sq)}
                style={{ backgroundColor: bgHex }}
                className="relative flex items-center justify-center cursor-pointer transition-colors duration-150"
                data-square={sq}
                aria-label={piece ? `${sq} ${piece}` : sq}
              >
                {/* Coordinates inside squares */}
                {/* File coordinate on bottom rank (bottom-right) */}
                {rIdx === 7 && (
                  <span
                    style={{ color: coordColor }}
                    className="absolute bottom-0.5 right-1.5 font-bold text-[10px] sm:text-[11px] select-none pointer-events-none leading-none"
                  >
                    {file}
                  </span>
                )}
                {/* Rank coordinate on first column (top-left) */}
                {fIdx === 0 && (
                  <span
                    style={{ color: coordColor }}
                    className="absolute top-1 left-1.5 font-bold text-[10px] sm:text-[11px] select-none pointer-events-none leading-none"
                  >
                    {rank}
                  </span>
                )}

                {/* Quiet Move Target Dot */}
                {targetInfo && !targetInfo.isCapture && !piece && (
                  <div className="absolute z-10 w-3.5 h-3.5 rounded-full bg-slate-900/25 pointer-events-none shadow-xs" />
                )}

                {/* Capture Move Target Ring */}
                {targetInfo && (targetInfo.isCapture || piece) && (
                  <div className="absolute z-10 w-[84%] h-[84%] rounded-full border-4 border-slate-900/30 pointer-events-none" />
                )}

                {/* Staunton Piece SVG with ~150ms movement animation and ~90% square size */}
                {piece && (
                  <svg
                    viewBox="0 0 44 44"
                    className="w-[90%] h-[90%] z-2 transition-all duration-150 ease-out active:scale-95 pointer-events-none"
                  >
                    {PIECE_SVGS[piece]}
                  </svg>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* SVG Best Move Arrow Overlay */}
      {arrowCoordinates && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          <defs>
            <marker
              id="best-arrow-head"
              markerWidth="4"
              markerHeight="4"
              refX="2"
              refY="2"
              orient="auto"
            >
              <polygon points="0 0, 4 2, 0 4" fill="#06b6d4" />
            </marker>
          </defs>
          <line
            x1={arrowCoordinates.x1}
            y1={arrowCoordinates.y1}
            x2={arrowCoordinates.x2}
            y2={arrowCoordinates.y2}
            stroke="#06b6d4"
            strokeWidth="3.2"
            strokeLinecap="round"
            markerEnd="url(#best-arrow-head)"
            opacity="0.9"
          />
        </svg>
      )}
    </div>
  );
};
