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

export const STANDARD_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const VALID_RESULTS = ['1-0', '0-1', '1/2-1/2'];

/**
 * A PGN file may contain many games. Returns only the first one so chess.js can parse it.
 */
export function extractFirstGame(pgnText: string): string {
  const text = pgnText.replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim();
  // A new game starts at a header line that follows a blank line after movetext.
  const lines = text.split('\n');
  let seenMovetext = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('[') && seenMovetext) {
      return lines.slice(0, i).join('\n').trim();
    }
    if (line && !line.startsWith('[') && !line.startsWith('%')) {
      seenMovetext = true;
    }
  }
  return text;
}

/** Removes chess.js placeholder values ("?", "????.??.??", null) from headers. */
function cleanHeaders(raw: Record<string, string | null | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === null || value === undefined) continue;
    const v = String(value).trim();
    if (!v || /^[?.\s-]+$/.test(v)) continue;
    out[key] = v;
  }
  return out;
}

/** Reads a game termination marker ("1-0", "0-1", "1/2-1/2", "*") at the end of the movetext. */
function resultFromMovetext(pgn: string): string | null {
  const withoutComments = pgn.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  const match = withoutComments.trim().match(/(1-0|0-1|1\/2-1\/2|\*)\s*$/);
  return match ? match[1] : null;
}

/**
 * Parses raw PGN text into structured headers, moves, and FENs.
 * Enforces fair-play constraint (flags unfinished games with result '*')
 * and gracefully rejects Chess960 / unsupported variants.
 */
export function parsePgn(pgnText: string): ParsedPgnResult {
  const cleanPgn = extractFirstGame(pgnText || '');
  if (!cleanPgn) {
    throw new Error('Empty PGN text provided');
  }

  // Check headers for variant / Chess960
  const variantMatch = cleanPgn.match(/\[Variant\s+"([^"]+)"\]/i);
  if (variantMatch && !['standard', 'from position'].includes(variantMatch[1].toLowerCase())) {
    const is960 = /960|fischer/i.test(variantMatch[1]);
    return {
      headers: { White: 'Unknown', Black: 'Unknown', Result: '*' },
      moves: [],
      initialFen: STANDARD_START_FEN,
      isUnfinished: true,
      isChess960OrVariant: true,
      variantError: is960
        ? 'Chess960 is not supported. Review Lens supports standard chess only.'
        : `Variant "${variantMatch[1]}" is not supported. Review Lens supports standard chess only.`,
    };
  }

  const chess = new Chess();
  try {
    chess.loadPgn(cleanPgn, { strict: false });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse PGN: ${errorMsg}`);
  }

  const headers = cleanHeaders(chess.getHeaders() as Record<string, string | null>);

  // Replay moves from the start to collect fenBefore, fenAfter, uci, etc.
  let replayChess: Chess;
  try {
    replayChess = new Chess(headers.FEN || undefined);
  } catch {
    throw new Error('Failed to parse PGN: the [FEN] header is not a valid position.');
  }
  const initialFen = replayChess.fen();
  const history = chess.history({ verbose: true });

  const moves: ParsedGameMove[] = [];

  for (let i = 0; i < history.length; i++) {
    const fenBefore = replayChess.fen();
    const hMove = history[i];

    let applied;
    try {
      applied = replayChess.move({
        from: hMove.from,
        to: hMove.to,
        promotion: hMove.promotion,
      });
    } catch {
      applied = null;
    }

    if (!applied) {
      throw new Error(`Illegal move encountered during replay: ${hMove.san} at ply ${i + 1}`);
    }

    const fenAfter = replayChess.fen();
    const uci = `${applied.from}${applied.to}${applied.promotion ? applied.promotion : ''}`;
    // Use the FEN's fullmove counter so games starting from a custom position are numbered correctly.
    const moveNumber = parseInt(fenBefore.split(' ')[5] || '1', 10) || 1;

    moves.push({
      ply: i + 1,
      moveNumber,
      turn: applied.color,
      san: applied.san,
      uci,
      from: applied.from,
      to: applied.to,
      captured: applied.captured,
      promotion: applied.promotion,
      isCheck: replayChess.inCheck(),
      isCheckmate: replayChess.isCheckmate(),
      fenBefore,
      fenAfter,
    });
  }

  // Determine the result: header first, then the movetext marker, then the final position.
  let result = VALID_RESULTS.includes(headers.Result || '') ? headers.Result! : '';
  if (!result) {
    const fromText = resultFromMovetext(cleanPgn);
    if (fromText && VALID_RESULTS.includes(fromText)) result = fromText;
  }
  if (!result && moves.length > 0) {
    if (replayChess.isCheckmate()) {
      result = replayChess.turn() === 'w' ? '0-1' : '1-0';
    } else if (replayChess.isStalemate() || replayChess.isInsufficientMaterial()) {
      result = '1/2-1/2';
    }
  }

  const isUnfinished = !VALID_RESULTS.includes(result);

  return {
    headers: {
      ...headers,
      White: headers.White || 'White',
      Black: headers.Black || 'Black',
      Result: result || '*',
    },
    moves,
    initialFen,
    isUnfinished,
    isChess960OrVariant: false,
  };
}
