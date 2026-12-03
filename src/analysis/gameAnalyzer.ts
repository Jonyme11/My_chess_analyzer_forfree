import { Chess } from 'chess.js';
import { stockfish, StockfishService } from '../engine/stockfishService';
import { classifyMove } from './classification';
import { ENGINE_CONFIG } from './classificationConfig';
import {
  calculateAcpl,
  capCentipawns,
  calculateGameAccuracy,
  calculateMoveAccuracy,
  estimatePerformanceRating,
} from './math';
import { findMatchingOpening } from './openingBook';
import { parsePgn, STANDARD_START_FEN } from './pgnParser';
import {
  AnalyzedMove,
  GameReviewResult,
  MoveClassification,
  PlayerStats,
  PositionEvaluation,
} from './types';

export interface AnalysisProgress {
  currentPly: number;
  totalPlies: number;
  percentage: number;
  status: 'parsing' | 'evaluating' | 'classifying' | 'completed' | 'cancelled';
  currentMoveSan?: string;
  depth: number;
}

export interface AnalyzeGameOptions {
  depth?: number;
  engine?: StockfishService;
  onProgress?: (progress: AnalysisProgress) => void;
  allowStudyOrUnfinished?: boolean;
}

/**
 * Executes the complete post-game analysis pipeline for a chess game.
 */
export async function analyzeGame(
  pgnText: string,
  options: AnalyzeGameOptions = {}
): Promise<GameReviewResult> {
  const depth = options.depth || ENGINE_CONFIG.defaultDepth;
  const engine = options.engine || stockfish;
  const onProgress = options.onProgress;

  const currentJobId = engine.resetCancel();

  // 1. Parse PGN
  onProgress?.({
    currentPly: 0,
    totalPlies: 0,
    percentage: 0,
    status: 'parsing',
    depth,
  });

  const parsed = parsePgn(pgnText);

  if (parsed.isChess960OrVariant) {
    throw new Error(parsed.variantError || 'Chess variants are not supported.');
  }

  if (parsed.isUnfinished && !options.allowStudyOrUnfinished) {
    throw new Error(
      'Fair-play constraint: This game is marked as unfinished (Result "*"). Review Lens evaluates finished games or completed studies only.'
    );
  }

  const moves = parsed.moves;
  const totalPlies = moves.length;

  if (totalPlies === 0) {
    throw new Error('No moves found in the provided PGN.');
  }

  // Collect all FENs to evaluate:
  // ply 0: starting position
  // ply 1 to N: position after move i
  const fensToEvaluate: { ply: number; fen: string }[] = [
    { ply: 0, fen: parsed.initialFen },
  ];
  for (let i = 0; i < moves.length; i++) {
    fensToEvaluate.push({
      ply: i + 1,
      fen: moves[i].fenAfter,
    });
  }

  // 2. Sequential Stockfish Evaluation
  const evaluations: PositionEvaluation[] = [];
  const evalCache = new Map<string, PositionEvaluation>();

  for (let i = 0; i < fensToEvaluate.length; i++) {
    // Check if this job was cancelled or replaced by a new job
    if (engine.isCancelRequested() || currentJobId !== engine.getCurrentJobId()) {
      onProgress?.({
        currentPly: i,
        totalPlies: fensToEvaluate.length,
        percentage: Math.round((i / fensToEvaluate.length) * 100),
        status: 'cancelled',
        depth,
      });
      throw new Error('Analysis was cancelled.');
    }

    const item = fensToEvaluate[i];
    const moveSan = i > 0 ? moves[i - 1].san : 'Starting position';

    onProgress?.({
      currentPly: i,
      totalPlies: fensToEvaluate.length,
      percentage: Math.max(1, Math.round((i / fensToEvaluate.length) * 92)),
      status: 'evaluating',
      currentMoveSan: moveSan,
      depth,
    });

    let evaluation: PositionEvaluation;
    const fenKey = item.fen.split(' ').slice(0, 4).join(' ');

    // Fast short-circuit for checkmate positions to avoid engine hangs
    let isTerminal = false;
    try {
      const testChess = new Chess(item.fen);
      if (testChess.isCheckmate()) {
        isTerminal = true;
        const turn = item.fen.split(' ')[1];
        // If it's White's turn and White is checkmated, Black won (White win% = 0, score = -9900)
        // If it's Black's turn and Black is checkmated, White won (White win% = 100, score = +9900)
        const isWhiteCheckmated = turn === 'w';
        const scoreNormalizedWhite = isWhiteCheckmated ? -10000 : 10000;
        const winProbabilityWhite = isWhiteCheckmated ? 0 : 100;
        evaluation = {
          fen: item.fen,
          ply: item.ply,
          depth,
          mate: 0, // side to move is mated
          scoreNormalizedWhite,
          winProbabilityWhite,
          winProbabilitySide: 0,
          multiPvLines: [],
        };
      } else if (testChess.isDraw()) {
        isTerminal = true;
        evaluation = {
          fen: item.fen,
          ply: item.ply,
          depth,
          cp: 0,
          scoreNormalizedWhite: 0,
          winProbabilityWhite: 50,
          winProbabilitySide: 50,
          multiPvLines: [],
        };
      }
    } catch {
      // ignore
    }

    if (!isTerminal) {
      if (evalCache.has(fenKey)) {
        const cached = evalCache.get(fenKey)!;
        evaluation = { ...cached, ply: item.ply };
      } else {
        evaluation = await engine.evaluatePosition(item.fen, item.ply, depth);
        evalCache.set(fenKey, evaluation);
      }
    }

    evaluations.push(evaluation!);
  }

  // 3. Move Classification & Accuracy Calculation
  onProgress?.({
    currentPly: totalPlies,
    totalPlies: totalPlies,
    percentage: 96,
    status: 'classifying',
    depth,
  });

  const analyzedMoves: AnalyzedMove[] = [];
  const allMovesSoFar: string[] = [];
  const isStandardStart =
    parsed.initialFen.split(' ').slice(0, 4).join(' ') ===
    STANDARD_START_FEN.split(' ').slice(0, 4).join(' ');

  let prevMoveClassification:
    | {
        to: string;
        captured?: string;
        winLoss: number;
        classification?: MoveClassification;
      }
    | null = null;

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

    // Playing the engine's own top choice loses nothing by definition; any apparent
    // drop is just search noise between two separate evaluations.
    const isTopEngineMove =
      !!evalBefore.bestMoveUci &&
      (evalBefore.bestMoveUci === move.uci || evalBefore.multiPvLines[0]?.uci === move.uci);

    const winLoss = isTopEngineMove ? 0 : Math.max(0, winBefore - winAfter);
    const accuracy = isTopEngineMove ? 100 : calculateMoveAccuracy(winBefore, winAfter);

    const moverCpBefore = capCentipawns(
      isWhiteTurn ? evalBefore.scoreNormalizedWhite : -evalBefore.scoreNormalizedWhite
    );
    const moverCpAfter = capCentipawns(
      isWhiteTurn ? evalAfter.scoreNormalizedWhite : -evalAfter.scoreNormalizedWhite
    );
    const centipawnLoss = isTopEngineMove ? 0 : Math.max(0, moverCpBefore - moverCpAfter);

    // Convert engine bestMoveUci to SAN
    let bestMoveSan: string | undefined;
    if (evalBefore.bestMoveUci) {
      try {
        const tempChess = new Chess(move.fenBefore);
        const fromSq = evalBefore.bestMoveUci.slice(0, 2);
        const toSq = evalBefore.bestMoveUci.slice(2, 4);
        const promo =
          evalBefore.bestMoveUci.length > 4 ? evalBefore.bestMoveUci[4] : undefined;
        const res = tempChess.move({ from: fromSq, to: toSq, promotion: promo });
        if (res) bestMoveSan = res.san;
      } catch {
        // fallback
      }
    }

    const classificationRes = classifyMove({
      ply: move.ply,
      turn: move.turn,
      san: move.san,
      uci: move.uci,
      from: move.from,
      to: move.to,
      captured: move.captured,
      fenBefore: move.fenBefore,
      fenAfter: move.fenAfter,
      evalBefore,
      evalAfter,
      winBefore,
      winAfter,
      winLoss,
      allMovesSoFar: [...allMovesSoFar],
      prevMove: prevMoveClassification,
      isStandardStart,
    });

    const isKeyMoment =
      ['brilliant', 'blunder', 'miss', 'great'].includes(
        classificationRes.classification
      ) ||
      (classificationRes.classification === 'mistake' && winLoss >= 15);

    const analyzedMove: AnalyzedMove = {
      ...move,
      evalBefore,
      evalAfter,
      winBefore,
      winAfter,
      winLoss,
      centipawnLoss,
      accuracy,
      classification: classificationRes.classification,
      classificationReason: classificationRes.reason,
      bestMoveSan: bestMoveSan || evalBefore.bestMoveUci,
      bestMoveUci: evalBefore.bestMoveUci,
      secondBestWinGap: classificationRes.secondBestWinGap,
      isKeyMoment,
    };

    analyzedMoves.push(analyzedMove);

    prevMoveClassification = {
      to: move.to,
      captured: move.captured,
      winLoss,
      classification: classificationRes.classification,
    };
  }

  // 4. Compute Aggregate Stats for White and Black
  const whiteMoves = analyzedMoves.filter((m) => m.turn === 'w');
  const blackMoves = analyzedMoves.filter((m) => m.turn === 'b');

  const createEmptyCounts = (): Record<MoveClassification, number> => ({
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
  });

  const countClassifications = (
    playerMoves: AnalyzedMove[]
  ): Record<MoveClassification, number> => {
    const counts = createEmptyCounts();
    for (const m of playerMoves) {
      counts[m.classification] = (counts[m.classification] || 0) + 1;
    }
    return counts;
  };

  const whiteCounts = countClassifications(whiteMoves);
  const blackCounts = countClassifications(blackMoves);

  const whiteAccuracy = calculateGameAccuracy(
    whiteMoves.map((m) => ({ accuracy: m.accuracy, winBefore: m.winBefore }))
  );
  const blackAccuracy = calculateGameAccuracy(
    blackMoves.map((m) => ({ accuracy: m.accuracy, winBefore: m.winBefore }))
  );

  const whiteAcpl = calculateAcpl(whiteMoves.map((m) => m.centipawnLoss));
  const blackAcpl = calculateAcpl(blackMoves.map((m) => m.centipawnLoss));

  const whiteEstimatedRating = estimatePerformanceRating(whiteAccuracy, whiteAcpl);
  const blackEstimatedRating = estimatePerformanceRating(blackAccuracy, blackAcpl);

  const whiteStats: PlayerStats = {
    accuracy: whiteAccuracy,
    estimatedRating: whiteEstimatedRating,
    acpl: whiteAcpl,
    counts: whiteCounts,
  };

  const blackStats: PlayerStats = {
    accuracy: blackAccuracy,
    estimatedRating: blackEstimatedRating,
    acpl: blackAcpl,
    counts: blackCounts,
  };

  const matchedOpening = isStandardStart
    ? findMatchingOpening(analyzedMoves.map((m) => m.san))
    : null;
  const openingName =
    parsed.headers.Opening ||
    (matchedOpening ? matchedOpening.name : isStandardStart ? 'Unknown Opening' : 'Custom Position');
  const eco = parsed.headers.ECO || (matchedOpening ? matchedOpening.eco : '');

  onProgress?.({
    currentPly: totalPlies,
    totalPlies: totalPlies,
    percentage: 100,
    status: 'completed',
    depth,
  });

  return {
    headers: parsed.headers,
    openingName,
    eco,
    moves: analyzedMoves,
    evaluations,
    white: whiteStats,
    black: blackStats,
    totalPlies,
    analyzedAt: new Date().toISOString(),
    targetDepth: depth,
  };
}
