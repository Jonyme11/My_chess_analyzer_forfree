import { describe, expect, it } from 'vitest';
import {
  classifyMove,
  isMaterialSacrifice,
  isTrivialRecapture,
} from '../classification';
import {
  calculateAcpl,
  calculateGameAccuracies,
  calculateMoveAccuracy,
  centipawnsToWinProbability,
  estimatePerformanceRating,
  formatEvaluation,
  mateToCentipawns,
} from '../math';
import { findMatchingOpening, isMoveInOpeningBook } from '../openingBook';
import { parseUciInfoLine } from '../../engine/stockfishService';
import { parsePgn } from '../pgnParser';
import { PositionEvaluation } from '../types';

describe('Chess Review Lens - Analysis Pipeline Math', () => {
  it('converts centipawns to win probability correctly', () => {
    // 0 cp must equal exactly 50%
    const winZero = centipawnsToWinProbability(0);
    expect(winZero).toBeCloseTo(50.0, 1);

    // +100 cp gives ~59.1%
    const win100 = centipawnsToWinProbability(100);
    expect(win100).toBeGreaterThan(58);
    expect(win100).toBeLessThan(61);

    // -100 cp gives ~40.9%
    const winMinus100 = centipawnsToWinProbability(-100);
    expect(winMinus100).toBeGreaterThan(39);
    expect(winMinus100).toBeLessThan(42);

    // Extreme values should clamp safely
    expect(centipawnsToWinProbability(5000)).toBe(100);
    expect(centipawnsToWinProbability(-5000)).toBe(0);
  });

  it('converts mate scores to capped centipawns', () => {
    expect(mateToCentipawns(1)).toBe(9900);
    expect(mateToCentipawns(2)).toBe(9800);
    expect(mateToCentipawns(-1)).toBe(-9900);
    expect(mateToCentipawns(-3)).toBe(-9700);
    // mate 0 = side to move is already checkmated
    expect(mateToCentipawns(0)).toBe(-10000);
  });

  it('calculates move accuracy according to Lichess/chess formula', () => {
    // 0 loss must yield 100% accuracy
    expect(calculateMoveAccuracy(50, 50)).toBe(100);
    // Win gain due to engine depth should still give 100%
    expect(calculateMoveAccuracy(50, 55)).toBe(100);

    // 10% win loss
    const acc10 = calculateMoveAccuracy(60, 50);
    expect(acc10).toBeGreaterThan(60);
    expect(acc10).toBeLessThan(67);

    // 25% win loss (blunder)
    const acc25 = calculateMoveAccuracy(75, 50);
    expect(acc25).toBeLessThan(35);

    // Severe loss clamps to 0
    expect(calculateMoveAccuracy(90, 5)).toBe(0);
  });

  it('calculates game accuracy with volatility and harmonic weighting', () => {
    const steady = [50, 52, 50, 51, 50, 52, 50];
    const perfect = calculateGameAccuracies(
      steady,
      steady.slice(1).map((_, i) => ({ turn: i % 2 === 0 ? ('w' as const) : ('b' as const), accuracy: 100 }))
    );
    expect(perfect).toEqual({ white: 100, black: 100 });

    // White blunders once in an otherwise clean game.
    const swing = [50, 52, 50, 15, 18, 14, 16, 12, 14, 10, 12];
    const accs = [100, 98, 15, 100, 98, 100, 95, 100, 97, 100];
    const result = calculateGameAccuracies(
      swing,
      accs.map((accuracy, i) => ({ turn: i % 2 === 0 ? ('w' as const) : ('b' as const), accuracy }))
    );
    expect(result.white).toBeLessThan(70);
    expect(result.black).toBeGreaterThan(95);
  });

  it('estimates performance rating from accuracy', () => {
    expect(estimatePerformanceRating(98.5)).toBeGreaterThan(2700);
    expect(estimatePerformanceRating(67)).toBe(900);
    expect(estimatePerformanceRating(82)).toBeGreaterThan(1500);
    expect(estimatePerformanceRating(82)).toBeLessThan(1700);
    expect(estimatePerformanceRating(55)).toBeLessThan(600);
  });
});

describe('Classification Rules & Sacrifices', () => {
  it('correctly distinguishes trivial recaptures from sacrifices', () => {
    const prevMove = { to: 'd4', captured: 'p' };
    const recaptureMove = { to: 'd4', captured: 'q', san: 'Qxd4' };
    expect(isTrivialRecapture(prevMove, recaptureMove)).toBe(true);

    const nonRecapture = { to: 'f3', captured: undefined, san: 'Nf3' };
    expect(isTrivialRecapture(prevMove, nonRecapture)).toBe(false);
  });

  it('does NOT mark trivial recaptures as Brilliant', () => {
    const dummyEval: PositionEvaluation = {
      fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/3QP3/8/PPP2PPP/RNB1KBNR b KQkq - 0 3',
      ply: 6,
      depth: 14,
      scoreNormalizedWhite: 0,
      winProbabilityWhite: 50,
      winProbabilitySide: 50,
      multiPvLines: [],
    };

    const res = classifyMove({
      ply: 6,
      turn: 'w',
      san: 'Qxd4',
      uci: 'd1d4',
      from: 'd1',
      to: 'd4',
      captured: 'q',
      fenBefore: 'r1bqkbnr/pppp1ppp/2n5/4p3/3qP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3',
      fenAfter: 'r1bqkbnr/pppp1ppp/2n5/4p3/3QP3/8/PPP2PPP/RNB1KBNR b KQkq - 0 3',
      evalBefore: dummyEval,
      evalAfter: dummyEval,
      winBefore: 50,
      winAfter: 50,
      winLoss: 0,
      allMovesSoFar: ['e4', 'e5', 'd4', 'exd4', 'c3', 'Qd4', 'Qxd4'],
      prevMove: { to: 'd4', captured: 'p', winLoss: 0 },
    });

    expect(res.classification).not.toBe('brilliant');
  });

  it('classifies book moves', () => {
    const dummyEval: PositionEvaluation = {
      fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',
      ply: 2,
      depth: 14,
      scoreNormalizedWhite: 20,
      winProbabilityWhite: 52,
      winProbabilitySide: 52,
      multiPvLines: [],
    };

    const res = classifyMove({
      ply: 2,
      turn: 'b',
      san: 'e5',
      uci: 'e7e5',
      from: 'e7',
      to: 'e5',
      fenBefore: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
      fenAfter: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',
      evalBefore: dummyEval,
      evalAfter: dummyEval,
      winBefore: 48,
      winAfter: 48,
      winLoss: 0,
      allMovesSoFar: ['e4', 'e5'],
      prevMove: null,
    });

    expect(res.classification).toBe('book');
  });

  it('classifies blunders, mistakes, inaccuracies, and misses', () => {
    const dummyEval: PositionEvaluation = {
      fen: '8/8/8/8/8/8/8/8 w - - 0 1',
      ply: 10,
      depth: 14,
      scoreNormalizedWhite: 0,
      winProbabilityWhite: 50,
      winProbabilitySide: 50,
      multiPvLines: [],
    };

    // Blunder: 25% win loss
    const blunderRes = classifyMove({
      ply: 10,
      turn: 'w',
      san: 'Kf1',
      uci: 'e1f1',
      from: 'e1',
      to: 'f1',
      fenBefore: '',
      fenAfter: '',
      evalBefore: dummyEval,
      evalAfter: dummyEval,
      winBefore: 70,
      winAfter: 45,
      winLoss: 25,
      allMovesSoFar: ['a3', 'a6', 'h3', 'h6', 'b3', 'b6', 'g3', 'g6', 'Kf1'],
      prevMove: null,
    });
    expect(blunderRes.classification).toBe('blunder');

    // Miss: opponent blundered previously (winLoss >= 10, winBefore >= 65), mover blew it (winLoss >= 10)
    const missRes = classifyMove({
      ply: 11,
      turn: 'b',
      san: 'Kh8',
      uci: 'g8h8',
      from: 'g8',
      to: 'h8',
      fenBefore: '',
      fenAfter: '',
      evalBefore: dummyEval,
      winBefore: 75,
      winAfter: 60,
      winLoss: 15,
      evalAfter: dummyEval,
      allMovesSoFar: ['a3', 'a6', 'h3', 'h6', 'b3', 'b6', 'g3', 'g6', 'Kf1', 'Kh8'],
      prevMove: { to: 'f1', winLoss: 22, classification: 'blunder' },
    });
    expect(missRes.classification).toBe('miss');
  });

  it('classifies Great only when every other move would leave the mover worse off', () => {
    const dummyEval: PositionEvaluation = {
      fen: '8/8/8/8/8/8/8/8 w - - 0 1',
      ply: 20,
      depth: 14,
      scoreNormalizedWhite: 150,
      winProbabilityWhite: 65,
      winProbabilitySide: 65,
      bestMoveUci: 'd4d5',
      multiPvLines: [
        { multipv: 1, depth: 14, scoreNormalizedWhite: 150, winProbabilityWhite: 65, pv: ['d4d5'], uci: 'd4d5' },
        { multipv: 2, depth: 14, scoreNormalizedWhite: -110, winProbabilityWhite: 40, pv: ['c2c3'], uci: 'c2c3' },
      ],
    };

    const ctx: Parameters<typeof classifyMove>[0] = {
      ply: 20,
      turn: 'w' as const,
      san: 'd5',
      uci: 'd4d5',
      from: 'd4',
      to: 'd5',
      fenBefore: '',
      fenAfter: '',
      evalBefore: dummyEval,
      evalAfter: dummyEval,
      winBefore: 65,
      winAfter: 65,
      winLoss: 0,
      allMovesSoFar: ['a3', 'a6', 'h3', 'h6', 'b3', 'b6', 'g3', 'g6', 'c3', 'c6', 'd4', 'd5'],
      prevMove: null,
    };
    const res = classifyMove(ctx);
    expect(res.classification).toBe('great');

    // Runner-up still keeps a comfortable game: just "best", not "great".
    const comfortable: PositionEvaluation = {
      ...dummyEval,
      winProbabilityWhite: 85,
      multiPvLines: [
        { ...dummyEval.multiPvLines[0], winProbabilityWhite: 85 },
        { ...dummyEval.multiPvLines[1], winProbabilityWhite: 62 },
      ],
    };
    expect(classifyMove({ ...ctx, evalBefore: comfortable, winBefore: 85, winAfter: 85 }).classification).toBe('best');
  });
});

describe('PGN Parser Edge Cases & Fair-Play Constraints', () => {
  it('parses standard PGN with headers and comments', () => {
    const pgn = `[Event "FIDE World Championship"]
[Site "London"]
[Date "2018.11.09"]
[White "Carlsen, Magnus"]
[Black "Caruana, Fabiano"]
[Result "1/2-1/2"]

1. e4 {Opening move} 1... c5 2. Nf3 Nc6 3. Bb5 g6 1/2-1/2`;

    const parsed = parsePgn(pgn);
    expect(parsed.headers.White).toBe('Carlsen, Magnus');
    expect(parsed.headers.Black).toBe('Caruana, Fabiano');
    expect(parsed.headers.Result).toBe('1/2-1/2');
    expect(parsed.isUnfinished).toBe(false);
    expect(parsed.moves.length).toBe(6);
    expect(parsed.moves[0].san).toBe('e4');
    expect(parsed.moves[1].san).toBe('c5');
  });

  it('enforces fair-play: flags unfinished games with result "*"', () => {
    const unfinishedPgn = `[Event "Live Chess"]
[White "Player1"]
[Black "Player2"]
[Result "*"]

1. e4 e5 2. Nf3 *`;

    const parsed = parsePgn(unfinishedPgn);
    expect(parsed.isUnfinished).toBe(true);
  });

  it('rejects Chess960 and unsupported variants gracefully', () => {
    const chess960Pgn = `[Event "Chess960 Championship"]
[Variant "Chess960"]
[Result "1-0"]

1. e4 e5 1-0`;

    const parsed = parsePgn(chess960Pgn);
    expect(parsed.isChess960OrVariant).toBe(true);
    expect(parsed.variantError).toContain('Chess960');
  });
});

describe('Regression tests for engine parsing, parser and classification fixes', () => {
  it('parses UCI info lines without confusing "multipv" with "pv"', () => {
    const info = parseUciInfoLine(
      'info depth 10 seldepth 14 multipv 2 score cp 25 nodes 27686 nps 285422 hashfull 8 time 97 pv d2d4 g8f6 c2c4'
    );
    expect(info).not.toBeNull();
    expect(info!.multipv).toBe(2);
    expect(info!.depth).toBe(10);
    expect(info!.cp).toBe(25);
    expect(info!.pv).toEqual(['d2d4', 'g8f6', 'c2c4']);

    const mate = parseUciInfoLine('info depth 5 seldepth 4 multipv 1 score mate -2 nodes 10 pv e8f8 a1a8');
    expect(mate!.mate).toBe(-2);
    expect(mate!.pv[0]).toBe('e8f8');

    // Bound-only scores and non-score lines are ignored
    expect(parseUciInfoLine('info depth 12 multipv 1 score cp 30 lowerbound nodes 1 pv e2e4')).toBeNull();
    expect(parseUciInfoLine('info string NNUE evaluation using nn.nnue')).toBeNull();
  });

  it('formats evaluations from White\'s point of view', () => {
    expect(formatEvaluation({ scoreNormalizedWhite: 45, winProbabilityWhite: 54 })).toBe('+0.5');
    expect(formatEvaluation({ scoreNormalizedWhite: -120, winProbabilityWhite: 39 })).toBe('-1.2');
    expect(formatEvaluation({ mate: 3, scoreNormalizedWhite: 9700, winProbabilityWhite: 100 })).toBe('M3');
    expect(formatEvaluation({ mate: 3, scoreNormalizedWhite: -9700, winProbabilityWhite: 0 })).toBe('-M3');
    expect(formatEvaluation({ mate: 0, scoreNormalizedWhite: 10000, winProbabilityWhite: 100 })).toBe('1-0');
  });

  it('cleans chess.js placeholder headers', () => {
    const parsed = parsePgn('[White "Alice"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0');
    expect(parsed.headers.Black).toBe('Black');
    expect(parsed.headers.Event).toBeUndefined();
    expect(parsed.headers.Date).toBeUndefined();
    expect(parsed.moves[6].isCheckmate).toBe(true);
  });

  it('infers the result from movetext or a final checkmate when the Result header is missing', () => {
    expect(parsePgn('1. e4 e5 2. Nf3 Nc6 1/2-1/2').headers.Result).toBe('1/2-1/2');
    const mated = parsePgn('1. f3 e5 2. g4 Qh4#');
    expect(mated.headers.Result).toBe('0-1');
    expect(mated.isUnfinished).toBe(false);
    expect(parsePgn('1. e4 e5 2. Nf3').isUnfinished).toBe(true);
  });

  it('reads only the first game of a multi-game PGN file', () => {
    const parsed = parsePgn(
      '[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 1-0\n\n[White "C"]\n[Black "D"]\n[Result "0-1"]\n\n1. d4 d5 0-1\n'
    );
    expect(parsed.headers.White).toBe('A');
    expect(parsed.moves.map((m) => m.san)).toEqual(['e4', 'e5']);
  });

  it('numbers moves correctly for games starting from a FEN with Black to move', () => {
    const parsed = parsePgn(
      '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 30"]\n[Result "1/2-1/2"]\n\n30... Kd7 31. e4 1/2-1/2'
    );
    expect(parsed.moves[0].moveNumber).toBe(30);
    expect(parsed.moves[0].turn).toBe('b');
    expect(parsed.moves[1].moveNumber).toBe(31);
  });

  it('does not treat an even trade (knight takes knight, pawn recaptures) as a sacrifice', () => {
    // 1. e4 d5 2. Nc3 Nf6 3. Nd5?? style: white knight captures a knight on d5 defended by a pawn
    const fenBefore = 'rnbqkb1r/ppp1pppp/8/3n4/8/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 4';
    const fenAfter = 'rnbqkb1r/ppp1pppp/8/3N4/8/8/PPPP1PPP/R1BQKBNR b KQkq - 0 4';
    expect(
      isMaterialSacrifice(fenBefore, fenAfter, 'w', { san: 'Nxd5', uci: 'c3d5', from: 'c3', to: 'd5', captured: 'n' }, null)
    ).toBe(false);
  });

  it('detects a real piece sacrifice (bishop into a pawn capture)', () => {
    // Bxf7+ gives up a bishop for a pawn: the king can recapture, a net loss of 2
    const fenBefore = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const fenAfter = 'r1bqk2r/pppp1Bpp/2n2n2/2b1p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4';
    expect(
      isMaterialSacrifice(fenBefore, fenAfter, 'w', { san: 'Bxf7+', uci: 'c4f7', from: 'c4', to: 'f7', captured: 'p' }, null)
    ).toBe(true);
  });

  it('matches opening book lines by whole moves', () => {
    expect(isMoveInOpeningBook(['e4', 'c5', 'Nf3'])).toBe(true);
    expect(isMoveInOpeningBook(['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Qb6'])).toBe(false);
    expect(findMatchingOpening(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O'])?.name).toBe(
      'Ruy Lopez: Morphy Defense'
    );
  });

  it('never awards Great or Miss to a move that is not the engine top move', () => {
    const evalBefore: PositionEvaluation = {
      fen: '8/8/8/8/8/8/8/8 w - - 0 1',
      ply: 20,
      depth: 14,
      scoreNormalizedWhite: 150,
      winProbabilityWhite: 65,
      winProbabilitySide: 65,
      bestMoveUci: 'd4d5',
      multiPvLines: [
        { multipv: 1, depth: 14, scoreNormalizedWhite: 150, winProbabilityWhite: 65, pv: ['d4d5'], uci: 'd4d5' },
        { multipv: 2, depth: 14, scoreNormalizedWhite: -110, winProbabilityWhite: 40, pv: ['c2c3'], uci: 'c2c3' },
      ],
    };
    const res = classifyMove({
      ply: 21,
      turn: 'w',
      san: 'a3',
      uci: 'a2a3',
      from: 'a2',
      to: 'a3',
      fenBefore: '',
      fenAfter: '',
      evalBefore,
      evalAfter: evalBefore,
      winBefore: 65,
      winAfter: 64.5,
      winLoss: 0.5,
      allMovesSoFar: ['a4', 'a5', 'a3'],
      prevMove: null,
    });
    expect(res.classification).not.toBe('great');

    const topMove = classifyMove({
      ply: 21,
      turn: 'w',
      san: 'd5',
      uci: 'd4d5',
      from: 'd4',
      to: 'd5',
      fenBefore: '',
      fenAfter: '',
      evalBefore,
      evalAfter: evalBefore,
      winBefore: 75,
      winAfter: 60,
      winLoss: 15,
      allMovesSoFar: ['a4', 'a5', 'd5'],
      prevMove: { to: 'f1', winLoss: 22, classification: 'blunder' },
    });
    expect(topMove.classification).not.toBe('miss');
  });
});
