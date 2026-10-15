import { describe, expect, it } from 'vitest';
import {
  classifyMove,
  isMaterialSacrifice,
  isTrivialRecapture,
} from '../classification';
import {
  calculateAcpl,
  calculateGameAccuracy,
  calculateMoveAccuracy,
  centipawnsToWinProbability,
  estimatePerformanceRating,
  mateToCentipawns,
} from '../math';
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
    expect(mateToCentipawns(0)).toBe(0);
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
    const perfectMoves = [
      { accuracy: 100, winBefore: 50 },
      { accuracy: 100, winBefore: 55 },
      { accuracy: 100, winBefore: 60 },
    ];
    expect(calculateGameAccuracy(perfectMoves)).toBe(100);

    const blunderedGame = [
      { accuracy: 100, winBefore: 50 },
      { accuracy: 95, winBefore: 52 },
      { accuracy: 10, winBefore: 55 }, // 1 massive blunder in contested position
      { accuracy: 90, winBefore: 30 },
    ];
    const acc = calculateGameAccuracy(blunderedGame);
    // Harmonic penalty should bring accuracy down significantly
    expect(acc).toBeLessThan(75);
  });

  it('estimates performance rating based on accuracy and ACPL', () => {
    const grandmaster = estimatePerformanceRating(98.5, 8);
    expect(grandmaster).toBeGreaterThan(2500);

    const intermediate = estimatePerformanceRating(82, 35);
    expect(intermediate).toBeGreaterThan(1500);
    expect(intermediate).toBeLessThan(1900);

    const beginner = estimatePerformanceRating(55, 95);
    expect(beginner).toBeLessThan(1000);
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

  it('classifies Great move when second-best line is >= 10% worse', () => {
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
        { multipv: 2, depth: 14, scoreNormalizedWhite: -50, winProbabilityWhite: 45, pv: ['c2c3'], uci: 'c2c3' },
      ],
    };

    const res = classifyMove({
      ply: 20,
      turn: 'w',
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
    });

    expect(res.classification).toBe('great');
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
