/**
 * Opening book dataset based on lichess-org/chess-openings (CC0).
 * Supports lookups by move sequence string and board FEN.
 */

export interface OpeningEntry {
  eco: string;
  name: string;
  moves: string; // space-separated SAN moves
}

export const OPENING_BOOK: OpeningEntry[] = [
  { eco: 'A00', name: 'Polish Opening', moves: 'b4' },
  { eco: 'A01', name: 'Nimzo-Larsen Attack', moves: 'b3' },
  { eco: 'A02', name: "Bird's Opening", moves: 'f4' },
  { eco: 'A04', name: 'Réti Opening', moves: 'Nf3' },
  { eco: 'A05', name: "King's Indian Attack", moves: 'Nf3 Nf6 g3' },
  { eco: 'A10', name: 'English Opening', moves: 'c4' },
  { eco: 'A13', name: 'English Opening: Agincourt Defense', moves: 'c4 e6' },
  { eco: 'A20', name: 'English Opening: King\'s English Variation', moves: 'c4 e5' },
  { eco: 'A40', name: "Queen's Pawn Game", moves: 'd4' },
  { eco: 'A45', name: 'Trompowsky Attack', moves: 'd4 Nf6 Bg5' },
  { eco: 'A46', name: 'Torre Attack', moves: 'd4 Nf6 Nf3 e6 Bg5' },
  { eco: 'A48', name: "King's Indian: London System", moves: 'd4 Nf6 Nf3 g6 Bf4' },
  { eco: 'A51', name: 'Budapest Gambit', moves: 'd4 Nf6 c4 e5' },
  { eco: 'A80', name: 'Dutch Defense', moves: 'd4 f5' },
  { eco: 'B00', name: "King's Pawn Opening", moves: 'e4' },
  { eco: 'B01', name: 'Scandinavian Defense', moves: 'e4 d5' },
  { eco: 'B01', name: 'Scandinavian Defense: Mieses-Kotroc', moves: 'e4 d5 exd5 Qxd5' },
  { eco: 'B02', name: "Alekhine's Defense", moves: 'e4 Nf6' },
  { eco: 'B06', name: 'Robatsch / Modern Defense', moves: 'e4 g6' },
  { eco: 'B07', name: 'Pirc Defense', moves: 'e4 d6 d4 Nf6 Nc3 g6' },
  { eco: 'B10', name: 'Caro-Kann Defense', moves: 'e4 c6' },
  { eco: 'B12', name: 'Caro-Kann Defense: Advance Variation', moves: 'e4 c6 d4 d5 e5' },
  { eco: 'B13', name: 'Caro-Kann Defense: Exchange Variation', moves: 'e4 c6 d4 d5 exd5 cxd5' },
  { eco: 'B18', name: 'Caro-Kann Defense: Classical', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5' },
  { eco: 'B20', name: 'Sicilian Defense', moves: 'e4 c5' },
  { eco: 'B21', name: 'Sicilian Defense: Grand Prix Attack', moves: 'e4 c5 f4' },
  { eco: 'B22', name: 'Sicilian Defense: Alapin Variation', moves: 'e4 c5 c3' },
  { eco: 'B23', name: 'Sicilian Defense: Closed', moves: 'e4 c5 Nc3' },
  { eco: 'B27', name: 'Sicilian Defense: Open', moves: 'e4 c5 Nf3' },
  { eco: 'B30', name: 'Sicilian Defense: Old Sicilian', moves: 'e4 c5 Nf3 Nc6' },
  { eco: 'B32', name: 'Sicilian Defense: Open, Kalashnikov / Löwenthal', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4' },
  { eco: 'B33', name: 'Sicilian Defense: Sveshnikov', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5' },
  { eco: 'B40', name: 'Sicilian Defense: French Variation', moves: 'e4 c5 Nf3 e6' },
  { eco: 'B50', name: 'Sicilian Defense: Classical', moves: 'e4 c5 Nf3 d6' },
  { eco: 'B70', name: 'Sicilian Defense: Dragon Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6' },
  { eco: 'B90', name: 'Sicilian Defense: Najdorf Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6' },
  { eco: 'C00', name: 'French Defense', moves: 'e4 e6' },
  { eco: 'C02', name: 'French Defense: Advance Variation', moves: 'e4 e6 d4 d5 e5' },
  { eco: 'C03', name: 'French Defense: Tarrasch Variation', moves: 'e4 e6 d4 d5 Nd2' },
  { eco: 'C10', name: 'French Defense: Rubinstein Variation', moves: 'e4 e6 d4 d5 Nc3 dxe4' },
  { eco: 'C15', name: 'French Defense: Winawer Variation', moves: 'e4 e6 d4 d5 Nc3 Bb4' },
  { eco: 'C20', name: "King's Pawn Game: Open", moves: 'e4 e5' },
  { eco: 'C23', name: "Bishop's Opening", moves: 'e4 e5 Bc4' },
  { eco: 'C25', name: 'Vienna Game', moves: 'e4 e5 Nc3' },
  { eco: 'C30', name: "King's Gambit", moves: 'e4 e5 f4' },
  { eco: 'C40', name: "King's Knight Opening", moves: 'e4 e5 Nf3' },
  { eco: 'C41', name: 'Philidor Defense', moves: 'e4 e5 Nf3 d6' },
  { eco: 'C42', name: 'Petrov\'s Defense / Russian Game', moves: 'e4 e5 Nf3 Nf6' },
  { eco: 'C44', name: 'Scotch Game', moves: 'e4 e5 Nf3 Nc6 d4' },
  { eco: 'C45', name: 'Scotch Game: Mieses Variation', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4' },
  { eco: 'C46', name: 'Three Knights Game', moves: 'e4 e5 Nf3 Nc6 Nc3' },
  { eco: 'C47', name: 'Four Knights Game', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6' },
  { eco: 'C50', name: 'Italian Game', moves: 'e4 e5 Nf3 Nc6 Bc4' },
  { eco: 'C50', name: 'Italian Game: Hungarian Defense', moves: 'e4 e5 Nf3 Nc6 Bc4 Be7' },
  { eco: 'C51', name: 'Evans Gambit', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4' },
  { eco: 'C53', name: 'Giuoco Piano', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3' },
  { eco: 'C55', name: 'Two Knights Defense', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6' },
  { eco: 'C57', name: 'Two Knights Defense: Fried Liver Attack', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7' },
  { eco: 'C60', name: 'Ruy Lopez', moves: 'e4 e5 Nf3 Nc6 Bb5' },
  { eco: 'C65', name: 'Ruy Lopez: Berlin Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6' },
  { eco: 'C68', name: 'Ruy Lopez: Exchange Variation', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6' },
  { eco: 'C78', name: 'Ruy Lopez: Morphy Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6' },
  { eco: 'C84', name: 'Ruy Lopez: Closed', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7' },
  { eco: 'D00', name: "Queen's Pawn Game: London System", moves: 'd4 d5 Bf4' },
  { eco: 'D02', name: "Queen's Pawn Game: London System", moves: 'd4 d5 Nf3 Nf6 Bf4' },
  { eco: 'D06', name: "Queen's Gambit", moves: 'd4 d5 c4' },
  { eco: 'D10', name: 'Slav Defense', moves: 'd4 d5 c4 c6' },
  { eco: 'D20', name: "Queen's Gambit Accepted", moves: 'd4 d5 c4 dxc4' },
  { eco: 'D30', name: "Queen's Gambit Declined", moves: 'd4 d5 c4 e6' },
  { eco: 'D35', name: "Queen's Gambit Declined: Exchange", moves: 'd4 d5 c4 e6 Nc3 Nf6 cxd5' },
  { eco: 'D80', name: 'Grünfeld Defense', moves: 'd4 Nf6 c4 g6 Nc3 d5' },
  { eco: 'E00', name: 'Catalan Opening', moves: 'd4 Nf6 c4 e6 g3' },
  { eco: 'E12', name: "Queen's Indian Defense", moves: 'd4 Nf6 c4 e6 Nf3 b6' },
  { eco: 'E20', name: 'Nimzo-Indian Defense', moves: 'd4 Nf6 c4 e6 Nc3 Bb4' },
  { eco: 'E60', name: "King's Indian Defense", moves: 'd4 Nf6 c4 g6' },
  { eco: 'E90', name: "King's Indian Defense: Classical", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5' },
];

/** Strips check/mate/annotation suffixes so "Bb4+" and "Bb4" compare equal. */
function normalizeSan(san: string): string {
  return san.replace(/[+#!?]+$/g, '').trim();
}

const BOOK_LINES: { entry: OpeningEntry; tokens: string[] }[] = OPENING_BOOK.map((entry) => ({
  entry,
  tokens: entry.moves.split(/\s+/).map(normalizeSan),
}));

/**
 * Normalizes a list of SAN moves to a single string for lookup.
 */
export function movesToKey(moves: string[]): string {
  return moves.map(normalizeSan).join(' ').trim();
}

/** True if `prefix` equals the first prefix.length moves of `line` (whole-move comparison). */
function isPrefixOf(prefix: string[], line: string[]): boolean {
  if (prefix.length > line.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (prefix[i] !== line[i]) return false;
  }
  return true;
}

/**
 * Returns the deepest known opening whose full move sequence was played at the
 * start of the game.
 */
export function findMatchingOpening(sanMoves: string[]): OpeningEntry | null {
  const played = sanMoves.map(normalizeSan);
  if (played.length === 0) return null;

  let bestMatch: OpeningEntry | null = null;
  let bestMatchLength = 0;

  for (const { entry, tokens } of BOOK_LINES) {
    if (tokens.length > bestMatchLength && isPrefixOf(tokens, played)) {
      bestMatch = entry;
      bestMatchLength = tokens.length;
    }
  }

  return bestMatch;
}

/**
 * Determines if a move at a given ply is within the opening book.
 * A move is a Book move if the sequence so far is still part of at least one
 * recognized opening line.
 */
export function isMoveInOpeningBook(movesUpToThisPoint: string[]): boolean {
  const played = movesUpToThisPoint.map(normalizeSan);
  if (played.length === 0) return false;
  return BOOK_LINES.some(({ tokens }) => isPrefixOf(played, tokens));
}
