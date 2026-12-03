import { getCachedMonthGames, setCachedMonthGames } from './chessComDb';

export interface ChessComGameSummary {
  url: string;
  pgn: string;
  time_control: string;
  end_time: number;
  rated: boolean;
  time_class: string;
  rules: string;
  white: {
    username: string;
    rating: number;
    result: string;
  };
  black: {
    username: string;
    rating: number;
    result: string;
  };
  finalResult: string; // "1-0" | "0-1" | "1/2-1/2"
  dateString: string;
}

export interface PlayerArchivesResult {
  username: string;
  archives: string[]; // List of monthly archive URLs, e.g. [".../2024/04", ".../2024/05"]
  latestMonthGames: ChessComGameSummary[];
  currentMonthLabel: string;
  /** Index in `archives` of the oldest month that has been loaded. */
  loadedArchiveIndex: number;
  hasOlderMonths: boolean;
}

// In-memory cache for months
const memoryMonthCache = new Map<string, { games: ChessComGameSummary[]; cachedAt: number }>();

/** The current month's archive keeps growing, so it is only cached briefly. */
const CURRENT_MONTH_TTL_MS = 5 * 60 * 1000;

function archiveLabel(archiveUrl: string): string {
  const parts = archiveUrl.replace(/\/+$/, '').split('/');
  return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
}

/** True if the archive URL (".../games/YYYY/MM") is for the current or a future month. */
function isOpenMonth(archiveUrl: string, now = new Date()): boolean {
  const m = archiveUrl.match(/(\d{4})\/(\d{2})\/?$/);
  if (!m) return true;
  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  // Use UTC with a 1-day margin since archives are keyed by UTC month.
  const margin = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const latestClosedYear = margin.getUTCFullYear();
  const latestClosedMonth = margin.getUTCMonth() + 1;
  return year > latestClosedYear || (year === latestClosedYear && month >= latestClosedMonth);
}

function isFresh(cachedAt: number | undefined, archiveUrl: string): boolean {
  if (!isOpenMonth(archiveUrl)) return true;
  return cachedAt !== undefined && Date.now() - cachedAt < CURRENT_MONTH_TTL_MS;
}

/**
 * Normalizes Chess.com result strings to standard PGN results.
 */
export function normalizeResult(whiteResult: string, blackResult: string): string | null {
  const winReasons = ['win'];
  const drawReasons = [
    'agreed',
    'repetition',
    'stalemate',
    'insufficient',
    '50move',
    'timevsinsufficient',
  ];

  if (winReasons.includes(whiteResult)) return '1-0';
  if (winReasons.includes(blackResult)) return '0-1';
  if (drawReasons.includes(whiteResult) || drawReasons.includes(blackResult)) return '1/2-1/2';

  return null;
}

/**
 * Helper to fetch with 429 / Retry-After rate-limiting compliance.
 */
async function fetchWithRetry(url: string, retries = 2): Promise<Response> {
  // No custom headers: browsers forbid/preflight them (e.g. User-Agent), which breaks CORS
  // against the public API. A plain GET is a "simple" request and needs no preflight.
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new Error('Network error: could not reach Chess.com. Check your connection and try again.');
  }

  if (res.status === 429 && retries > 0) {
    const retryAfterHeader = res.headers.get('Retry-After');
    const parsedDelay = retryAfterHeader ? parseInt(retryAfterHeader, 10) : NaN;
    const delaySec = Number.isFinite(parsedDelay) ? Math.min(30, Math.max(1, parsedDelay)) : 3;
    await new Promise((r) => setTimeout(r, delaySec * 1000));
    return fetchWithRetry(url, retries - 1);
  }

  return res;
}

/**
 * Parses games from a raw Chess.com monthly archive response.
 */
function parseMonthlyArchiveGames(rawGames: any[]): ChessComGameSummary[] {
  const games: ChessComGameSummary[] = [];

  for (const g of rawGames) {
    // Only standard chess games
    if (g.rules && g.rules !== 'chess') continue;
    if (!g.pgn) continue;

    const normalizedRes = normalizeResult(g.white?.result, g.black?.result);
    if (!normalizedRes) continue; // Only finished games

    const date = new Date((g.end_time || Date.now() / 1000) * 1000);

    games.push({
      url: g.url,
      pgn: g.pgn,
      time_control: g.time_control || 'Standard',
      end_time: g.end_time,
      rated: !!g.rated,
      time_class: g.time_class || 'rapid',
      rules: g.rules || 'chess',
      white: {
        username: g.white?.username || 'White',
        rating: g.white?.rating || 1500,
        result: g.white?.result || '',
      },
      black: {
        username: g.black?.username || 'Black',
        rating: g.black?.rating || 1500,
        result: g.black?.result || '',
      },
      finalResult: normalizedRes,
      dateString: date.toLocaleDateString(),
    });
  }

  // Sort descending by end_time (most recent first)
  games.sort((a, b) => b.end_time - a.end_time);
  return games;
}

/**
 * Fetches games for a single monthly archive URL, with Memory and IndexedDB caching.
 */
export async function fetchMonthArchive(
  archiveUrl: string,
  onProgress?: (step: string) => void
): Promise<ChessComGameSummary[]> {
  const cacheKey = `month_${archiveUrl}`;

  // 1. Check in-memory cache
  const mem = memoryMonthCache.get(cacheKey);
  if (mem && isFresh(mem.cachedAt, archiveUrl)) {
    return mem.games;
  }

  // 2. Check IndexedDB cache
  const idbCached = await getCachedMonthGames<ChessComGameSummary[]>(cacheKey);
  if (idbCached && isFresh(idbCached.cachedAt, archiveUrl)) {
    memoryMonthCache.set(cacheKey, { games: idbCached.data, cachedAt: idbCached.cachedAt });
    return idbCached.data;
  }

  // 3. Network fetch
  const label = archiveLabel(archiveUrl);
  onProgress?.(`Loading games from ${label}...`);

  const res = await fetchWithRetry(archiveUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch archive ${label}: HTTP ${res.status}`);
  }

  const data = await res.json();
  const games = parseMonthlyArchiveGames(Array.isArray(data?.games) ? data.games : []);

  // Save to both caches
  const cachedAt = Date.now();
  memoryMonthCache.set(cacheKey, { games, cachedAt });
  await setCachedMonthGames(cacheKey, games);

  return games;
}

/**
 * Step 1 of fast import:
 * Fetches the user archives list, then loads ONLY the latest month archive.
 * Never fetches all archives at once.
 */
export async function fetchUserLatestArchive(
  username: string,
  onProgress?: (step: string) => void
): Promise<PlayerArchivesResult> {
  const cleanUser = username.trim().toLowerCase();
  if (!cleanUser) {
    throw new Error('Please enter a Chess.com username');
  }

  onProgress?.(`Fetching archive list for ${cleanUser}...`);

  const archivesUrl = `https://api.chess.com/pub/player/${encodeURIComponent(cleanUser)}/games/archives`;
  const archivesRes = await fetchWithRetry(archivesUrl);

  if (!archivesRes.ok) {
    if (archivesRes.status === 404) {
      throw new Error(`Player "${cleanUser}" was not found on Chess.com.`);
    }
    throw new Error(`Failed to fetch player archives: HTTP ${archivesRes.status}`);
  }

  const data = await archivesRes.json();
  const rawArchives: string[] = data.archives || [];

  if (rawArchives.length === 0) {
    return {
      username: cleanUser,
      archives: [],
      latestMonthGames: [],
      currentMonthLabel: 'No archives',
      loadedArchiveIndex: -1,
      hasOlderMonths: false,
    };
  }

  // Walk back from the newest month until we find finished games (a month can be empty,
  // e.g. on the 1st, or contain only variants/unfinished games). Bounded to a few requests.
  const MAX_EMPTY_MONTHS = 3;
  let index = rawArchives.length - 1;
  let games: ChessComGameSummary[] = [];
  for (let tries = 0; index >= 0 && tries <= MAX_EMPTY_MONTHS; tries++, index--) {
    const label = archiveLabel(rawArchives[index]);
    onProgress?.(`Loading games from ${label}...`);
    games = await fetchMonthArchive(rawArchives[index], onProgress);
    if (games.length > 0) break;
  }
  const loadedIndex = Math.max(0, games.length > 0 ? index : index + 1);

  return {
    username: cleanUser,
    archives: rawArchives,
    latestMonthGames: games,
    currentMonthLabel: archiveLabel(rawArchives[loadedIndex]),
    loadedArchiveIndex: loadedIndex,
    hasOlderMonths: loadedIndex > 0,
  };
}
