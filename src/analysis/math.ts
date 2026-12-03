import {
  ACCURACY_CONFIG,
  WIN_PROBABILITY_CONFIG,
} from './classificationConfig';

/**
 * Converts a Stockfish mate score to an equivalent centipawn evaluation.
 * @param mate Number of moves to mate (+N = winning side mates in N, -N = losing side gets mated in N)
 */
export function mateToCentipawns(mate: number): number {
  // "mate 0" means the side to move is already checkmated: the worst possible score.
  if (mate === 0) return -WIN_PROBABILITY_CONFIG.mateBaseCp;
  const sign = Math.sign(mate);
  const moves = Math.abs(mate);
  // Mate in 1 is 9900 cp, Mate in 2 is 9800 cp, etc.
  const penalty = Math.min(1000, moves * WIN_PROBABILITY_CONFIG.mateStepCp);
  return sign * (WIN_PROBABILITY_CONFIG.mateBaseCp - penalty);
}

/**
 * Converts centipawns to win probability (0% to 100%) using the standard Lichess sigmoid model.
 * win% = 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)
 */
export function centipawnsToWinProbability(cp: number): number {
  // Prevent overflow in Math.exp
  if (cp > 4000) return 100;
  if (cp < -4000) return 0;

  const expTerm = Math.exp(WIN_PROBABILITY_CONFIG.cpMultiplier * cp);
  const winFraction = 2 / (1 + expTerm) - 1;
  const winPercent = 50 + 50 * winFraction;

  return Math.min(100, Math.max(0, winPercent));
}

/**
 * Computes move accuracy from win probability loss.
 * Formula: 103.1668 * exp(-0.04354 * winLoss) - 3.1669, clamped [0, 100]
 */
export function calculateMoveAccuracy(winBefore: number, winAfter: number): number {
  // Engine depth variance or deeper search may occasionally show a slight gain in win%
  // We treat any non-negative win change as 0 loss (100% accuracy)
  const winLoss = Math.max(0, winBefore - winAfter);

  const raw =
    ACCURACY_CONFIG.coefficientA * Math.exp(ACCURACY_CONFIG.coefficientB * winLoss) +
    ACCURACY_CONFIG.coefficientC;

  return Math.min(100, Math.max(0, Math.round(raw * 10) / 10));
}

/**
 * Combines volatility-weighted arithmetic mean and harmonic mean across all moves
 * to compute a player's overall game accuracy.
 *
 * Volatility weight w_i = 1 - ((winBefore - 50) / 50)^2
 * Critical positions near 50% win chance receive high weight;
 * completely winning/losing positions receive lower weight.
 */
export function calculateGameAccuracy(
  moves: Array<{ accuracy: number; winBefore: number }>
): number {
  if (moves.length === 0) return 100;

  let totalWeight = 0;
  let weightedArithmeticSum = 0;
  let weightedHarmonicSum = 0;

  for (const m of moves) {
    // Volatility weight: peaks at 1.0 when winBefore is 50%, with a floor of 0.15
    // so endgame moves are still counted.
    const normalizedDist = Math.abs(m.winBefore - 50) / 50; // 0 at 50%, 1 at 0% or 100%
    const volatility = 1 - normalizedDist * normalizedDist;
    const weight = Math.max(0.15, volatility);

    totalWeight += weight;
    weightedArithmeticSum += weight * m.accuracy;

    // Harmonic term: penalizes blunders heavily (protect against divide by zero)
    const safeAccuracy = Math.max(1, m.accuracy);
    weightedHarmonicSum += weight / safeAccuracy;
  }

  if (totalWeight <= 0) return 100;

  const arithmeticMean = weightedArithmeticSum / totalWeight;
  const harmonicMean = totalWeight / weightedHarmonicSum;

  // Lichess style blend: 65% volatility-weighted mean + 35% harmonic mean
  const combined = 0.65 * arithmeticMean + 0.35 * harmonicMean;

  return Math.min(100, Math.max(0, Math.round(combined * 10) / 10));
}

/** Centipawn values are capped at +/-1000 for ACPL so mate scores don't explode the average. */
export const ACPL_CP_CAP = 1000;

export function capCentipawns(cp: number): number {
  return Math.max(-ACPL_CP_CAP, Math.min(ACPL_CP_CAP, cp));
}

/**
 * Formats an evaluation for display from White's point of view:
 * "+0.4", "-1.2", "M3" (White mates), "-M3" (Black mates), or the result once the game is over.
 */
export function formatEvaluation(e: {
  mate?: number;
  scoreNormalizedWhite: number;
  winProbabilityWhite: number;
}): string {
  if (e.mate !== undefined) {
    if (e.mate === 0) return e.winProbabilityWhite >= 50 ? '1-0' : '0-1';
    const whiteMates = e.scoreNormalizedWhite > 0;
    return `${whiteMates ? '' : '-'}M${Math.abs(e.mate)}`;
  }
  const pawns = e.scoreNormalizedWhite / 100;
  return (pawns >= 0 ? '+' : '') + pawns.toFixed(1);
}

/**
 * Calculates Average Centipawn Loss (ACPL)
 */
export function calculateAcpl(centipawnLosses: number[]): number {
  if (centipawnLosses.length === 0) return 0;
  const sum = centipawnLosses.reduce((acc, loss) => acc + Math.max(0, loss), 0);
  return Math.round((sum / centipawnLosses.length) * 10) / 10;
}

/**
 * Heuristic performance rating estimate derived from accuracy and ACPL.
 * Clearly labeled as a rough estimate.
 */
export function estimatePerformanceRating(accuracy: number, acpl: number): number {
  let baseRating: number;

  if (accuracy >= 98) {
    baseRating = 2500 + (accuracy - 98) * 125; // 2500 - 2750
  } else if (accuracy >= 92) {
    baseRating = 2100 + ((accuracy - 92) / 6) * 400; // 2100 - 2500
  } else if (accuracy >= 84) {
    baseRating = 1700 + ((accuracy - 84) / 8) * 400; // 1700 - 2100
  } else if (accuracy >= 74) {
    baseRating = 1300 + ((accuracy - 74) / 10) * 400; // 1300 - 1700
  } else if (accuracy >= 62) {
    baseRating = 900 + ((accuracy - 62) / 12) * 400; // 900 - 1300
  } else if (accuracy >= 50) {
    baseRating = 600 + ((accuracy - 50) / 12) * 300; // 600 - 900
  } else {
    baseRating = 400 + (accuracy / 50) * 200; // 400 - 600
  }

  // ACPL adjustment: low ACPL boosts rating, high ACPL dampens rating
  const acplAdjustment = Math.max(-150, Math.min(150, (40 - acpl) * 2));
  const finalRating = Math.round((baseRating + acplAdjustment) / 10) * 10;

  return Math.min(2850, Math.max(400, finalRating));
}
