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

function standardDeviation(xs: number[]): number {
  if (xs.length === 0) return 0;
  const mean = xs.reduce((sum, x) => sum + x, 0) / xs.length;
  return Math.sqrt(xs.reduce((sum, x) => sum + (x - mean) ** 2, 0) / xs.length);
}

/**
 * Game accuracy for both players, following Lichess's published method:
 * each move is weighted by how volatile the game was around it (standard deviation of
 * White's win% over a sliding window), and the result is the average of that weighted mean
 * and the plain harmonic mean. Errors made while the game is swinging count the most, and
 * the harmonic mean keeps a few bad moves from being hidden by many easy ones.
 *
 * @param winPercentsWhite White's win% for every position, starting position first (moves + 1 values)
 * @param moves each move's mover and its 0-100 move accuracy, in game order
 */
export function calculateGameAccuracies(
  winPercentsWhite: number[],
  moves: Array<{ turn: 'w' | 'b'; accuracy: number }>
): { white: number; black: number } {
  const n = moves.length;
  const windowSize = Math.max(2, Math.min(8, Math.floor(n / 10)));
  const windows: number[][] = [];
  const firstWindow = winPercentsWhite.slice(0, windowSize);
  for (let k = 0; k < Math.min(windowSize, winPercentsWhite.length) - 2; k++) windows.push(firstWindow);
  if (winPercentsWhite.length <= windowSize) {
    windows.push(winPercentsWhite);
  } else {
    for (let i = 0; i + windowSize <= winPercentsWhite.length; i++) {
      windows.push(winPercentsWhite.slice(i, i + windowSize));
    }
  }
  const weights = windows.map((w) => Math.max(0.5, Math.min(12, standardDeviation(w))));

  const forColor = (color: 'w' | 'b'): number => {
    let weightSum = 0;
    let weightedSum = 0;
    let inverseSum = 0;
    let count = 0;
    moves.forEach((m, i) => {
      if (m.turn !== color) return;
      const weight = weights[i] ?? 0.5;
      weightSum += weight;
      weightedSum += weight * m.accuracy;
      inverseSum += 1 / Math.max(1, m.accuracy);
      count++;
    });
    if (count === 0) return 100;
    const weightedMean = weightedSum / weightSum;
    const harmonicMean = count / inverseSum;
    const combined = (weightedMean + harmonicMean) / 2;
    return Math.min(100, Math.max(0, Math.round(combined * 10) / 10));
  };

  return { white: forColor('w'), black: forColor('b') };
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

/** Accuracy -> rating anchor points, tuned so typical club-level games land near Chess.com's game ratings. */
const RATING_CURVE: Array<[number, number]> = [
  [0, 100],
  [40, 250],
  [50, 400],
  [60, 650],
  [67, 900],
  [75, 1250],
  [80, 1500],
  [85, 1800],
  [90, 2150],
  [95, 2550],
  [98, 2800],
  [100, 3000],
];

/**
 * Rough "played like" rating for one game, interpolated from accuracy.
 * One game is a tiny sample, so this is only a ballpark figure.
 */
export function estimatePerformanceRating(accuracy: number): number {
  const acc = Math.max(0, Math.min(100, accuracy));
  for (let i = 1; i < RATING_CURVE.length; i++) {
    const [a1, r1] = RATING_CURVE[i];
    if (acc <= a1) {
      const [a0, r0] = RATING_CURVE[i - 1];
      const rating = r0 + ((acc - a0) / (a1 - a0)) * (r1 - r0);
      return Math.round(rating / 10) * 10;
    }
  }
  return RATING_CURVE[RATING_CURVE.length - 1][1];
}
