import { Chess } from 'chess.js';
import { getEnginePool, stockfish, StockfishService } from '../engine/stockfishService';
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

/** Checkmate / draw positions are scored directly instead of asking the engine. */
function terminalEvaluation(fen: string, ply: number, depth: number): PositionEvaluation | null {
  try {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) {
      // The side to move is mated.
      const isWhiteCheckmated = fen.split(' ')[1] === 'w';
      return {
        fen,
        ply,
        depth,
        mate: 0,
        scoreNormalizedWhite: isWhiteCheckmated ? -10000 : 10000,
        winProbabilityWhite: isWhiteCheckmated ? 0 : 100,
        winProbabilitySide: 0,
        multiPvLines: [],
      };
    }
    if (chess.isDraw()) {
      return {
        fen,
        ply,
        depth,
        cp: 0,
        scoreNormalizedWhite: 0,
        winProbabilityWhite: 50,
        winProbabilitySide: 50,
        multiPvLines: [],
      };
    }
  } catch {
    // Not a parseable position; let the engine handle it.
  }
  return null;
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

  // 2. Stockfish evaluation, spread across several engines running in parallel.
  const pool = options.engine ? [options.engine] : getEnginePool();
  for (const helper of pool) if (helper !== engine) helper.resetCancel();
  const isCancelled = () => engine.isCancelRequested() || currentJobId !== engine.getCurrentJobId();
  const throwCancelled = (done: number): never => {
    onProgress?.({
      currentPly: done,
      totalPlies: fensToEvaluate.length,
      percentage: Math.round((done / fensToEvaluate.length) * 100),
      status: 'cancelled',
      depth,
    });
    throw new Error('Analysis was cancelled.');
  };

  const slots: (PositionEvaluation | undefined)[] = new Array(fensToEvaluate.length);
  const fenKeyOf = (fen: string) => fen.split(' ').slice(0, 4).join(' ');
  type Job = { key: string; fen: string; ply: number };
  const queue: Job[] = [];
  const queuedKeys = new Set<string>();

  for (let i = 0; i < fensToEvaluate.length; i++) {
    const item = fensToEvaluate[i];
    const terminal = terminalEvaluation(item.fen, item.ply, depth);
    if (terminal) {
      slots[i] = terminal;
      continue;
    }
    const key = fenKeyOf(item.fen);
    if (!queuedKeys.has(key)) {
      queuedKeys.add(key);
      queue.push({ key, fen: item.fen, ply: item.ply });
    }
  }

  const results = new Map<string, PositionEvaluation>();
  const totalJobs = queue.length;
  const reportProgress = (lastPly?: number) => {
    const done = results.size;
    onProgress?.({
      currentPly: Math.round((done / Math.max(1, totalJobs)) * fensToEvaluate.length),
      totalPlies: fensToEvaluate.length,
      percentage: Math.max(1, Math.round((done / Math.max(1, totalJobs)) * 92)),
      status: 'evaluating',
      currentMoveSan:
        lastPly === undefined ? undefined : lastPly > 0 ? moves[lastPly - 1].san : 'Starting position',
      depth,
    });
  };
  reportProgress();

  const runEngine = async (worker: StockfishService, isPrimary: boolean) => {
    while (!isCancelled()) {
      const job = queue.shift();
      if (!job) return;
      try {
        results.set(job.key, await worker.evaluatePosition(job.fen, job.ply, depth));
        reportProgress(job.ply);
      } catch (err) {
        if (isCancelled()) return;
        // A helper engine that fails (e.g. low memory) hands its position back and retires.
        if (!isPrimary) {
          queue.unshift(job);
          return;
        }
        throw err;
      }
    }
  };

  try {
    await Promise.all(pool.map((worker, i) => runEngine(worker, i === 0)));
    // Positions handed back by helpers that retired after the main engine finished.
    await runEngine(engine, true);
  } catch (err) {
    for (const helper of pool) if (helper !== engine) helper.cancelAnalysis();
    throw err;
  }
  if (isCancelled()) throwCancelled(results.size);

  const evaluations: PositionEvaluation[] = fensToEvaluate.map((item, i) => {
    if (slots[i]) return slots[i]!;
    const evaluation = results.get(fenKeyOf(item.fen));
    if (!evaluation) throw new Error(`Analysis failed: no evaluation for position ${item.ply}.`);
    return { ...evaluation, ply: item.ply };
  });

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
