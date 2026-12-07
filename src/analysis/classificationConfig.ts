/**
 * Review Lens - Analysis & Classification Configuration
 *
 * All thresholds and constants are centralized here.
 * Formulas and heuristics are documented with rationale in DECISIONS.md.
 */

export const ENGINE_CONFIG = {
  defaultDepth: 16, // Good balance of speed and accuracy on mobile browsers
  minDepth: 10,
  maxDepth: 20,
  multiPv: 2, // Best + runner-up line: enough to detect Great moves (only lines 1-2 are used)
  hashMb: 16, // Per engine; several engines run in parallel
  maxParallelEngines: 4,
  threads: 1, // Single-threaded worker for mobile browser stability
};

export const WIN_PROBABILITY_CONFIG = {
  // Lichess standard sigmoid win% model coefficient
  // win% = 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)
  cpMultiplier: -0.00368208,
  // Capped centipawn value for mate scores
  mateBaseCp: 10000,
  mateStepCp: 100, // Mate in 1 is 9900 cp, Mate in 2 is 9800 cp, etc.
  mateMinCp: 9000,
};

export const ACCURACY_CONFIG = {
  // Formula: 103.1668 * exp(-0.04354 * winLoss) - 3.1669 clamped to [0, 100]
  coefficientA: 103.1668,
  coefficientB: -0.04354,
  coefficientC: -3.1669,
};

export const CLASSIFICATION_THRESHOLDS = {
  // Loss in win percentage (0 to 100)
  bestWinLoss: 0.5,       // loss <= 0.5% or top engine move
  excellentWinLoss: 2.0,  // loss < 2.0%
  goodWinLoss: 5.0,       // loss < 5.0%
  inaccuracyWinLoss: 10.0,// loss in [5.0, 10.0)%
  mistakeWinLoss: 20.0,   // loss in [10.0, 20.0)%
  blunderWinLoss: 20.0,   // loss >= 20.0%

  // Miss: opponent made a mistake/blunder giving mover >= 65% win probability,
  // but mover failed to capitalize (mover lost >= 10% win probability)
  missOpponentLossMin: 10.0,
  missMoverWinBeforeMin: 65.0,
  missMoverWinLossMin: 10.0,

  // Great move (Only move finding):
  // 1st engine move loss <= 1.0%, but the 2nd best move is significantly worse (>= 10 win% worse)
  greatMoveMaxLoss: 1.0,
  greatMoveRunnerUpGap: 20.0, // the 2nd best move is at least 20 win% worse...
  greatRunnerUpMaxWin: 45.0, // ...and would leave the mover worse off (below 45% win chance)
  // Only in games that are still undecided: no "great" moves in already won/lost positions.
  greatMinWinBefore: 15.0,
  greatMaxWinBefore: 85.0,

  // Brilliant move:
  // - Near top move (loss <= 1.5%)
  // - Sacrifices material (mover gives up piece value without immediate equal recapture)
  // - Mover was not already completely winning (winBefore <= 85%)
  // - Mover is not lost after (winAfter >= 40%)
  // - Not a trivial recapture of an already sacrificed piece
  // - Not in opening book
  brilliantMaxLoss: 1.5,
  brilliantMaxWinBefore: 85.0,
  brilliantMinWinAfter: 40.0,
};

export const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export const CLASSIFICATION_META = {
  book: {
    label: 'Book',
    color: '#a88865',
    badgeBg: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
    description: 'Standard opening book theory',
    iconShape: 'book',
  },
  brilliant: {
    label: 'Brilliant',
    color: '#1baaa6',
    badgeBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40 shadow-cyan-500/20',
    description: 'A stellar piece sacrifice that improves or maintains the advantage',
    iconShape: 'gem',
  },
  great: {
    label: 'Great',
    color: '#5b8bb4',
    badgeBg: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    description: 'The only winning or saving move in a complex position',
    iconShape: 'sparkle',
  },
  best: {
    label: 'Best',
    color: '#81b64c',
    badgeBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    description: 'Top engine recommendation',
    iconShape: 'star',
  },
  excellent: {
    label: 'Excellent',
    color: '#96bc4b',
    badgeBg: 'bg-green-500/15 text-green-400 border-green-500/30',
    description: 'Almost as good as the best move',
    iconShape: 'double-check',
  },
  good: {
    label: 'Good',
    color: '#8fa982',
    badgeBg: 'bg-lime-500/15 text-lime-400 border-lime-500/30',
    description: 'A solid, playable move that keeps the position in check',
    iconShape: 'check',
  },
  inaccuracy: {
    label: 'Inaccuracy',
    color: '#f0c15c',
    badgeBg: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
    description: 'Slightly sub-optimal move (5-10% win loss)',
    iconShape: 'question',
  },
  mistake: {
    label: 'Mistake',
    color: '#e58f2a',
    badgeBg: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
    description: 'Gives up a noticeable advantage (10-20% win loss)',
    iconShape: 'warning',
  },
  miss: {
    label: 'Miss',
    color: '#ee6b55',
    badgeBg: 'bg-pink-500/15 text-pink-400 border-pink-500/30',
    description: 'Missed a winning tactical chance after opponent erred',
    iconShape: 'target-miss',
  },
  blunder: {
    label: 'Blunder',
    color: '#ca3431',
    badgeBg: 'bg-red-500/15 text-red-400 border-red-500/30',
    description: 'A severe mistake that drastically shifts the game (20%+ win loss)',
    iconShape: 'cross',
  },
} as const;
