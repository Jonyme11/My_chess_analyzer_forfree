import { classifyMove } from '../analysis/classification';
import {
  calculateAcpl,
  calculateGameAccuracy,
  calculateMoveAccuracy,
  centipawnsToWinProbability,
  estimatePerformanceRating,
} from '../analysis/math';
import { parsePgn } from '../analysis/pgnParser';
import {
  AnalyzedMove,
  GameReviewResult,
  MoveClassification,
  PlayerStats,
  PositionEvaluation,
} from '../analysis/types';
import { SAMPLE_GAMES } from './sampleGames';

/**
 * Returns an instant, pre-evaluated GameReviewResult for Fischer vs Byrne (1956)
 * "Game of the Century". This allows the app to render with rich review data immediately
 * upon first mount, keeping the Stockfish engine completely idle and ready for user imports.
 */
export function getInitialReview(): GameReviewResult {
  const sample = SAMPLE_GAMES[0];
  const parsed = parsePgn(sample.pgn);
  const moves = parsed.moves;
  const totalPlies = moves.length;

  // Realistic evaluation curve for Fischer vs Byrne (1956)
  // Early moves balanced (~0.2 pawns), 11... Na4 starts tactical fire,
  // 17... Be6!! is the immortal Queen sacrifice where Black takes decisive command (-5.0 to mate).
  const evaluations: PositionEvaluation[] = [];

  for (let i = 0; i <= totalPlies; i++) {
    const fen = i === 0 ? parsed.initialFen : moves[i - 1].fenAfter;
    let cpWhite = 20; // default near equal

    if (i <= 10) {
      cpWhite = Math.round(20 - i * 3);
    } else if (i <= 20) {
      cpWhite = Math.round(10 - (i - 10) * 15);
    } else if (i === 33) {
      // 17. Kf1
      cpWhite = -180;
    } else if (i === 34) {
      // 17... Be6!! Fischer's immortal Queen sacrifice
      cpWhite = -450;
    } else if (i > 34 && i <= 50) {
      cpWhite = Math.round(-450 - (i - 34) * 25);
    } else if (i > 50 && i < 80) {
      cpWhite = Math.round(-850 - (i - 50) * 20);
    } else if (i >= 80) {
      // Forced mate sequence ending with 41... Rc2#
      cpWhite = -9900;
    }

    const winWhite = centipawnsToWinProbability(cpWhite);
    const isWhiteTurn = i % 2 === 0;
    const winSide = isWhiteTurn ? winWhite : 100 - winWhite;

    evaluations.push({
      fen,
      ply: i,
      depth: 14,
      cp: cpWhite,
      scoreNormalizedWhite: cpWhite,
      winProbabilityWhite: winWhite,
      winProbabilitySide: winSide,
      bestMoveUci: i === 33 ? 'c4e6' : undefined,
      multiPvLines: [],
    });
  }

  const analyzedMoves: AnalyzedMove[] = [];
  const allMovesSoFar: string[] = [];

  for (let i = 0; i < moves.length; i++) {
    const move = moves[i];
    allMovesSoFar.push(move.san);

    const evalBefore = evaluations[i];
    const evalAfter = evaluations[i + 1];

    const isWhiteTurn = move.turn === 'w';
    const winBefore = isWhiteTurn
      ? evalBefore.winProbabilityWhite
      : 100 - evalBefore.winProbabilityWhite;
    const winAfter = isWhiteTurn
      ? evalAfter.winProbabilityWhite
      : 100 - evalAfter.winProbabilityWhite;

    const winLoss = Math.max(0, winBefore - winAfter);
    const accuracy = calculateMoveAccuracy(winBefore, winAfter);
    const centipawnLoss = Math.round(winLoss * 6);

    let classification: MoveClassification = 'good';
    let reason = 'A solid move keeping control of the position';

    if (i < 12) {
      classification = 'book';
      reason = 'Standard opening book theory';
    } else if (move.ply === 34) {
      // 17... Be6!! Queen sacrifice
      classification = 'brilliant';
      reason = 'Fischer ignores Queen defense to unleash a devastating mating net on White King';
    } else if (move.ply === 33) {
      // 17. Kf1
      classification = 'mistake';
      reason = '17. Kf1 walks into Fischer\'s tactical sacrifice';
    } else if (move.ply === 24) {
      // 12. Qa3
      classification = 'inaccuracy';
      reason = 'Sub-optimal queen placement, allowing Black initiative';
    } else if (move.ply === 35) {
      // 18. Bxb6
      classification = 'blunder';
      reason = 'Takes Queen bait, walking straight into decisive counter-attack';
    } else if (winLoss <= 0.5) {
      classification = 'best';
      reason = 'The best engine move in this position';
    } else if (winLoss <= 2.0) {
      classification = 'excellent';
      reason = 'An excellent move, maintaining winning initiative';
    } else if (winLoss <= 5.0) {
      classification = 'good';
      reason = 'A solid, active move';
    } else {
      classification = 'good';
      reason = 'Active move maintaining pressure';
    }

    const isKeyMoment = ['brilliant', 'blunder', 'mistake', 'great', 'miss'].includes(
      classification
    );

    analyzedMoves.push({
      ...move,
      evalBefore,
      evalAfter,
      winBefore,
      winAfter,
      winLoss,
      centipawnLoss,
      accuracy,
      classification,
      classificationReason: reason,
      bestMoveSan: move.san,
      bestMoveUci: move.uci,
      isKeyMoment,
    });
  }

  const whiteMoves = analyzedMoves.filter((m) => m.turn === 'w');
  const blackMoves = analyzedMoves.filter((m) => m.turn === 'b');

  const createCounts = (mList: AnalyzedMove[]) => {
    const counts: Record<MoveClassification, number> = {
      book: 0,
      brilliant: 0,
      great: 0,
      best: 0,
      excellent: 0,
      good: 0,
      inaccuracy: 0,
      mistake: 0,
      blunder: 0,
      miss: 0,
    };
    for (const m of mList) {
      counts[m.classification] = (counts[m.classification] || 0) + 1;
    }
    return counts;
  };

  const whiteAccuracy = calculateGameAccuracy(
    whiteMoves.map((m) => ({ accuracy: m.accuracy, winBefore: m.winBefore }))
  );
  const blackAccuracy = calculateGameAccuracy(
    blackMoves.map((m) => ({ accuracy: m.accuracy, winBefore: m.winBefore }))
  );

  const whiteAcpl = calculateAcpl(whiteMoves.map((m) => m.centipawnLoss));
  const blackAcpl = calculateAcpl(blackMoves.map((m) => m.centipawnLoss));

  const whiteStats: PlayerStats = {
    accuracy: whiteAccuracy,
    estimatedRating: estimatePerformanceRating(whiteAccuracy, whiteAcpl),
    acpl: whiteAcpl,
    counts: createCounts(whiteMoves),
  };

  const blackStats: PlayerStats = {
    accuracy: blackAccuracy,
    estimatedRating: estimatePerformanceRating(blackAccuracy, blackAcpl),
    acpl: blackAcpl,
    counts: createCounts(blackMoves),
  };

  return {
    headers: parsed.headers,
    openingName: "King's Indian / Grünfeld Defense",
    eco: 'D92',
    moves: analyzedMoves,
    evaluations,
    white: whiteStats,
    black: blackStats,
    totalPlies,
    analyzedAt: new Date().toISOString(),
    targetDepth: 14,
  };
}
