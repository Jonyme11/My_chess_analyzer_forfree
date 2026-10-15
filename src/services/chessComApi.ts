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
  hasOlderMonths: boolean;
}

// In-memory cache for months
const memoryMonthCache = new Map<string, ChessComGameSummary[]>();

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
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'ReviewLensChessApp/1.0 (learning tool)',
    },
  });

  if (res.status === 429 && retries > 0) {
    const retryAfterHeader = res.headers.get('Retry-After');
    const delaySec = retryAfterHeader ? parseInt(retryAfterHeader, 10) : 3;
    await new Promise((r) => setTimeout(r, Math.max(1, delaySec) * 1000));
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
  if (memoryMonthCache.has(cacheKey)) {
    return memoryMonthCache.get(cacheKey)!;
  }

  // 2. Check IndexedDB cache
  const idbCached = await getCachedMonthGames<ChessComGameSummary[]>(cacheKey);
  if (idbCached && idbCached.length > 0) {
    memoryMonthCache.set(cacheKey, idbCached);
    return idbCached;
  }

  // 3. Network fetch
  const urlParts = archiveUrl.split('/');
  const label = `${urlParts[urlParts.length - 2]}/${urlParts[urlParts.length - 1]}`;
  onProgress?.(`Loading games from ${label}...`);

  const res = await fetchWithRetry(archiveUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch archive ${label}: HTTP ${res.status}`);
  }

  const data = await res.json();
  const games = parseMonthlyArchiveGames(data.games || []);

  // Save to both caches
  memoryMonthCache.set(cacheKey, games);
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
      hasOlderMonths: false,
    };
  }

  // The latest month is the last item in the list
  const latestArchiveUrl = rawArchives[rawArchives.length - 1];
  const urlParts = latestArchiveUrl.split('/');
  const latestMonthLabel = `${urlParts[urlParts.length - 2]}/${urlParts[urlParts.length - 1]}`;

  onProgress?.(`Loading latest month (${latestMonthLabel})...`);
  const latestGames = await fetchMonthArchive(latestArchiveUrl, onProgress);

  return {
    username: cleanUser,
    archives: rawArchives,
    latestMonthGames: latestGames,
    currentMonthLabel: latestMonthLabel,
    hasOlderMonths: rawArchives.length > 1,
  };
}
