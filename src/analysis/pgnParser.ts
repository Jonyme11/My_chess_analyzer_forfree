import { Chess } from 'chess.js';
import { GameHeaders } from './types';

export interface ParsedGameMove {
  ply: number;
  moveNumber: number;
  turn: 'w' | 'b';
  san: string;
  uci: string;
  from: string;
  to: string;
  captured?: string;
  promotion?: string;
  isCheck: boolean;
  isCheckmate: boolean;
  fenBefore: string;
  fenAfter: string;
}

export interface ParsedPgnResult {
  headers: GameHeaders;
  moves: ParsedGameMove[];
  initialFen: string;
  isUnfinished: boolean;
  isChess960OrVariant: boolean;
  variantError?: string;
}

/**
 * Parses raw PGN text into structured headers, moves, and FENs.
 * Enforces fair-play constraint (flags unfinished games with result '*')
 * and gracefully rejects Chess960 / unsupported variants.
 */
export function parsePgn(pgnText: string): ParsedPgnResult {
  const cleanPgn = pgnText.trim();
  if (!cleanPgn) {
    throw new Error('Empty PGN text provided');
  }

  const chess = new Chess();

  // Check headers for variant / Chess960
  const variantMatch = cleanPgn.match(/\[Variant\s+"([^"]+)"\]/i);
  if (variantMatch && variantMatch[1].toLowerCase() !== 'standard') {
    return {
      headers: { White: 'Unknown', Black: 'Unknown', Result: '*' },
      moves: [],
      initialFen: chess.fen(),
      isUnfinished: true,
      isChess960OrVariant: true,
      variantError: `Variant "${variantMatch[1]}" is not supported. Review Lens supports standard chess only.`,
    };
  }

  // Load PGN using chess.js
  try {
    chess.loadPgn(cleanPgn, { strict: false });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse PGN: ${errorMsg}`);
  }

  const headers = chess.header() as unknown as GameHeaders;
  const result = (headers.Result || '').trim();
  const isUnfinished = result === '*' || result === '' || !['1-0', '0-1', '1/2-1/2'].includes(result);

  // Check if initial FEN indicates non-standard starting arrangement
  const initialFenTag = headers.FEN;
  if (initialFenTag) {
    // Verify standard pieces
    const firstRank = initialFenTag.split(' ')[0];
    const isStandardRank1 = firstRank.endsWith('RNBQKBNR') || firstRank.endsWith('rnbqkbnr');
    // If Variant tag says chess960 or custom non-standard
    if (headers.Variant && headers.Variant.toLowerCase().includes('960')) {
      return {
        headers,
        moves: [],
        initialFen: initialFenTag,
        isUnfinished,
        isChess960OrVariant: true,
        variantError: 'Chess960 is not supported. Standard chess is required.',
      };
    }
  }

  // Replay moves from start to collect fenBefore, fenAfter, uci, etc.
  const replayChess = new Chess(headers.FEN || undefined);
  const initialFen = replayChess.fen();
  const history = chess.history({ verbose: true });

  const moves: ParsedGameMove[] = [];

  for (let i = 0; i < history.length; i++) {
    const fenBefore = replayChess.fen();
    const hMove = history[i];

    const applied = replayChess.move({
      from: hMove.from,
      to: hMove.to,
      promotion: hMove.promotion,
    });

    if (!applied) {
      throw new Error(`Illegal move encountered during replay: ${hMove.san} at ply ${i + 1}`);
    }

    const fenAfter = replayChess.fen();
    const uci = `${applied.from}${applied.to}${applied.promotion ? applied.promotion : ''}`;

    moves.push({
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      turn: applied.color,
      san: applied.san,
      uci,
      from: applied.from,
      to: applied.to,
      captured: applied.captured,
      promotion: applied.promotion,
      isCheck: replayChess.inCheck(),
      isCheckmate: replayChess.isGameOver() && replayChess.inCheck(),
      fenBefore,
      fenAfter,
    });
  }

  return {
    headers: {
      ...headers,
      White: headers.White || 'White Player',
      Black: headers.Black || 'Black Player',
      Result: headers.Result || '*',
    },
    moves,
    initialFen,
    isUnfinished,
    isChess960OrVariant: false,
  };
}
