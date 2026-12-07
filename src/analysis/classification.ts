import { Chess, Square } from 'chess.js';
import {
  CLASSIFICATION_THRESHOLDS,
  PIECE_VALUES,
} from './classificationConfig';
import { isMoveInOpeningBook } from './openingBook';
import { AnalyzedMove, MoveClassification, PositionEvaluation } from './types';

/**
 * Counts total material values for White and Black from a FEN string.
 */
export function calculateMaterial(fen: string): { white: number; black: number } {
  const boardPart = fen.split(' ')[0];
  let white = 0;
  let black = 0;

  for (const char of boardPart) {
    const lower = char.toLowerCase();
    if (PIECE_VALUES[lower] !== undefined) {
      if (char === char.toUpperCase()) {
        white += PIECE_VALUES[lower];
      } else {
        black += PIECE_VALUES[lower];
      }
    }
  }

  return { white, black };
}

/**
 * Determines whether a capture was an immediate trivial recapture
 * (e.g. taking back a piece of equal or lower value on the exact same square
 * that was just captured on the previous ply).
 */
export function isTrivialRecapture(
  prevMove: { to: string; captured?: string } | null,
  currentMove: { to: string; captured?: string; san: string }
): boolean {
  if (!prevMove || !prevMove.captured) return false;
  // If moving to the same square where opponent just captured
  if (prevMove.to === currentMove.to && currentMove.captured) {
    return true;
  }
  return false;
}

/**
 * Checks whether a move is a sacrifice.
 * A sacrifice occurs when:
 * 1. The mover's material balance decreased relative to opponent, OR
 * 2. Mover moved a valuable piece (Queen, Rook, Bishop, Knight) to a square
 *    where it can be captured by opponent's pawn or piece of lesser value.
 */
export function isMaterialSacrifice(
  fenBefore: string,
  fenAfter: string,
  turn: 'w' | 'b',
  move: { san: string; uci: string; from: string; to: string; captured?: string },
  prevMove: { to: string; captured?: string } | null
): boolean {
  // If this was a trivial recapture, it's not a sacrifice
  if (isTrivialRecapture(prevMove, move)) {
    return false;
  }

  const matBefore = calculateMaterial(fenBefore);
  const matAfter = calculateMaterial(fenAfter);

  const moverMatBefore = turn === 'w' ? matBefore.white : matBefore.black;
  const moverMatAfter = turn === 'w' ? matAfter.white : matAfter.black;
  const oppMatBefore = turn === 'w' ? matBefore.black : matBefore.white;
  const oppMatAfter = turn === 'w' ? matAfter.black : matAfter.white;

  const netBalanceBefore = moverMatBefore - oppMatBefore;
  const netBalanceAfter = moverMatAfter - oppMatAfter;

  // Case 1: Mover made an immediate net material sacrifice
  if (netBalanceAfter < netBalanceBefore) {
    return true;
  }

  // Case 2: Mover put a minor/major piece en prise: the opponent can take it with a
  // cheaper piece, and whatever the mover captured (if anything) doesn't pay for it.
  // e.g. Nxd5 (taking a knight) recaptured by a pawn is an even trade, NOT a sacrifice.
  try {
    const chess = new Chess(fenAfter);
    const movedPiece = chess.get(move.to as Square);
    if (!movedPiece) return false;
    const moverPieceVal = PIECE_VALUES[movedPiece.type] || 0;
    if (moverPieceVal < 3) return false;

    const capturedVal = move.captured ? PIECE_VALUES[move.captured] || 0 : 0;
    const opponentMoves = chess.moves({ verbose: true });
    for (const oppMove of opponentMoves) {
      if (oppMove.to !== move.to || !oppMove.captured) continue;
      const oppPieceVal = PIECE_VALUES[oppMove.piece] || 0;
      const netLoss = moverPieceVal - capturedVal;
      if (oppPieceVal < moverPieceVal && netLoss >= 2) {
        return true;
      }
    }
  } catch {
    // If chess.js validation fails, ignore
  }

  return false;
}

export interface ClassificationContext {
  ply: number;
  turn: 'w' | 'b';
  san: string;
  uci: string;
  from: string;
  to: string;
  captured?: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: PositionEvaluation;
  evalAfter: PositionEvaluation;
  winBefore: number; // Mover's win%
  winAfter: number;  // Mover's win%
  winLoss: number;   // Math.max(0, winBefore - winAfter)
  allMovesSoFar: string[]; // SAN list up to this move
  prevMove: { to: string; captured?: string; winLoss: number; classification?: MoveClassification } | null;
  /** False when the game started from a custom FEN: the opening book doesn't apply. */
  isStandardStart?: boolean;
}

/**
 * Moves that are "only moves" but need no insight: escaping check, forced replies (1-2 legal moves)
 * and grabbing a piece worth at least as much as the capturing piece.
 */
function isObviousMove(fenBefore: string, from: string, captured?: string): boolean {
  try {
    const chess = new Chess(fenBefore);
    // Escaping check is forced; finding the one safe square isn't a "great" discovery.
    if (chess.inCheck() || chess.moves().length <= 2) return true;
    if (captured) {
      const mover = chess.get(from as Square);
      const moverValue = mover ? PIECE_VALUES[mover.type] ?? 0 : 0;
      if ((PIECE_VALUES[captured] ?? 0) >= moverValue) return true;
    }
  } catch {
    // Unparseable position: don't treat it as obvious.
  }
  return false;
}

export function classifyMove(ctx: ClassificationContext): {
  classification: MoveClassification;
  reason: string;
  secondBestWinGap?: number;
} {
  const {
    turn,
    san,
    uci,
    from,
    to,
    captured,
    fenBefore,
    fenAfter,
    evalBefore,
    winBefore,
    winAfter,
    winLoss,
    allMovesSoFar,
    prevMove,
    isStandardStart = true,
  } = ctx;

  // 1. Opening Book
  if (isStandardStart && isMoveInOpeningBook(allMovesSoFar)) {
    return {
      classification: 'book',
      reason: 'Standard opening book theory',
    };
  }

  // Check engine top recommendation
  const topLineUci = evalBefore.multiPvLines?.[0]?.uci;
  const isTopEngineMove = evalBefore.bestMoveUci === uci || topLineUci === uci;

  // MultiPV comparison for Great move
  let secondBestWinGap: number | undefined;
  let secondBestWin: number | undefined;
  if (evalBefore.multiPvLines && evalBefore.multiPvLines.length >= 2) {
    const line1 = evalBefore.multiPvLines[0];
    const line2 = evalBefore.multiPvLines[1];
    // Win gap between 1st line and 2nd line
    const win1 = turn === 'w' ? line1.winProbabilityWhite : 100 - line1.winProbabilityWhite;
    const win2 = turn === 'w' ? line2.winProbabilityWhite : 100 - line2.winProbabilityWhite;
    secondBestWinGap = Math.max(0, win1 - win2);
    secondBestWin = win2;
  }

  // 2. Brilliant Move
  // - Near top move (winLoss <= 1.5%)
  // - Sacrifices material (not trivial recapture)
  // - Mover was not already winning huge (winBefore <= 85%)
  // - Not lost after (winAfter >= 40%)
  if (
    winLoss <= CLASSIFICATION_THRESHOLDS.brilliantMaxLoss &&
    winBefore <= CLASSIFICATION_THRESHOLDS.brilliantMaxWinBefore &&
    winAfter >= CLASSIFICATION_THRESHOLDS.brilliantMinWinAfter
  ) {
    const isSac = isMaterialSacrifice(
      fenBefore,
      fenAfter,
      turn,
      { san, uci, from, to, captured },
      prevMove
    );
    if (isSac) {
      return {
        classification: 'brilliant',
        reason: 'A spectacular piece sacrifice that maintains or increases the winning initiative',
      };
    }
  }

  // 3. Miss (Missed Win / Missed Opportunity)
  // Opponent erred on their previous move (giving mover a winning chance >= 65%),
  // but mover failed to capitalize and lost >= 10% win chance
  if (
    !isTopEngineMove &&
    prevMove &&
    prevMove.winLoss >= CLASSIFICATION_THRESHOLDS.missOpponentLossMin &&
    winBefore >= CLASSIFICATION_THRESHOLDS.missMoverWinBeforeMin &&
    winLoss >= CLASSIFICATION_THRESHOLDS.missMoverWinLossMin
  ) {
    return {
      classification: 'miss',
      reason: 'Missed a winning tactical chance after opponent made an error',
    };
  }

  // 4. Great Move (Only-move finding)
  // Top move, loss <= 1.0%, and runner-up line is at least 10% win worse
  // (An obvious recapture is "only move" in a trivial sense; don't celebrate it.)
  if (
    isTopEngineMove &&
    !isTrivialRecapture(prevMove, { to, captured, san }) &&
    winLoss <= CLASSIFICATION_THRESHOLDS.greatMoveMaxLoss &&
    secondBestWinGap !== undefined &&
    secondBestWinGap >= CLASSIFICATION_THRESHOLDS.greatMoveRunnerUpGap &&
    secondBestWin !== undefined &&
    secondBestWin < CLASSIFICATION_THRESHOLDS.greatRunnerUpMaxWin &&
    winBefore >= CLASSIFICATION_THRESHOLDS.greatMinWinBefore &&
    winBefore <= CLASSIFICATION_THRESHOLDS.greatMaxWinBefore &&
    !isObviousMove(fenBefore, from, captured)
  ) {
    return {
      classification: 'great',
      reason: `Found the only critical move. The runner-up line was ${Math.round(secondBestWinGap)}% worse.`,
      secondBestWinGap,
    };
  }

  // 5. Best Move
  if (isTopEngineMove || winLoss <= CLASSIFICATION_THRESHOLDS.bestWinLoss) {
    return {
      classification: 'best',
      reason: 'The best engine move in this position',
    };
  }

  // 6. Excellent
  if (winLoss < CLASSIFICATION_THRESHOLDS.excellentWinLoss) {
    return {
      classification: 'excellent',
      reason: 'An excellent move, virtually as good as the engine best move',
    };
  }

  // 7. Good
  if (winLoss < CLASSIFICATION_THRESHOLDS.goodWinLoss) {
    return {
      classification: 'good',
      reason: 'A solid move keeping control of the position',
    };
  }

  // 8. Inaccuracy
  if (winLoss < CLASSIFICATION_THRESHOLDS.inaccuracyWinLoss) {
    return {
      classification: 'inaccuracy',
      reason: `Sub-optimal move, giving up ${Math.round(winLoss)}% win chance`,
    };
  }

  // 9. Mistake
  if (winLoss < CLASSIFICATION_THRESHOLDS.mistakeWinLoss) {
    return {
      classification: 'mistake',
      reason: `A mistake that drops ${Math.round(winLoss)}% win chance`,
    };
  }

  // 10. Blunder
  return {
    classification: 'blunder',
    reason: `A severe blunder that shifts ${Math.round(winLoss)}% win chance`,
  };
}
