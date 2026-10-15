export type MoveClassification =
  | 'book'
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'miss';

export interface MultiPvInfo {
  multipv: number;
  depth: number;
  cp?: number;
  mate?: number;
  scoreNormalizedWhite: number; // centipawns normalized to White POV
  winProbabilityWhite: number; // 0-100%
  pv: string[]; // UCI moves
  san?: string;
  uci?: string;
}

export interface PositionEvaluation {
  fen: string;
  ply: number;
  depth: number;
  cp?: number; // Raw centipawns from engine
  mate?: number; // Mate in N (+N = white/turn mates, -N = gets mated)
  scoreNormalizedWhite: number; // Always positive = White ahead, negative = Black ahead
  winProbabilityWhite: number; // 0-100%
  winProbabilitySide: number; // 0-100% from side to move's POV
  bestMoveUci?: string;
  bestMoveSan?: string;
  multiPvLines: MultiPvInfo[];
}

export interface AnalyzedMove {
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
  evalBefore: PositionEvaluation;
  evalAfter: PositionEvaluation;
  winBefore: number; // From mover's perspective (0-100%)
  winAfter: number; // From mover's perspective (0-100%)
  winLoss: number; // Math.max(0, winBefore - winAfter)
  centipawnLoss: number; // Math.max(0, evalBefore - evalAfter in mover cp)
  accuracy: number; // 0-100%
  classification: MoveClassification;
  classificationReason: string;
  bestMoveSan?: string;
  bestMoveUci?: string;
  secondBestWinGap?: number;
  isKeyMoment: boolean;
}

export interface GameHeaders {
  Event?: string;
  Site?: string;
  Date?: string;
  Round?: string;
  White: string;
  Black: string;
  Result: string; // "1-0" | "0-1" | "1/2-1/2"
  WhiteElo?: string;
  BlackElo?: string;
  ECO?: string;
  Opening?: string;
  Termination?: string;
  TimeControl?: string;
  [key: string]: string | undefined;
}

export interface PlayerStats {
  accuracy: number;
  estimatedRating: number;
  acpl: number; // Average Centipawn Loss
  counts: Record<MoveClassification, number>;
}

export interface GameReviewResult {
  headers: GameHeaders;
  openingName: string;
  eco: string;
  moves: AnalyzedMove[];
  evaluations: PositionEvaluation[];
  white: PlayerStats;
  black: PlayerStats;
  totalPlies: number;
  analyzedAt: string;
  targetDepth: number;
}
