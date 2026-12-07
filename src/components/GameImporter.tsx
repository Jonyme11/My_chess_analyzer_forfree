import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  FileText,
  Loader2,
  Search,
  Settings2,
  Sparkles,
  UploadCloud,
  User,
} from 'lucide-react';
import { SAMPLE_GAMES } from '../data/sampleGames';
import {
  ChessComGameSummary,
  fetchMonthArchive,
  fetchUserLatestArchive,
  PlayerArchivesResult,
} from '../services/chessComApi';
import { readStorage, writeStorage } from '../utils/storage';

export interface AnalyzeRequest {
  pgn: string;
  depth: number;
  allowUnfinished: boolean;
  /** Side to show at the bottom of the board (e.g. the Chess.com user's colour). */
  orientation?: 'white' | 'black';
}

export interface GameImporterProps {
  onAnalyze: (request: AnalyzeRequest) => void;
  isAnalyzing: boolean;
}

type Tab = 'chesscom' | 'paste' | 'upload' | 'samples';

const USERNAME_KEY = 'review_lens_chesscom_user';
// v2: the defaults changed, so older saved choices are not reused.
const DEPTH_KEY = 'review_lens_depth_v2';

const DEPTH_OPTIONS = [
  { value: 12, label: 'Fast', hint: 'quick overview' },
  { value: 16, label: 'Balanced', hint: 'recommended' },
  { value: 20, label: 'Deep', hint: 'slowest, most precise' },
];

function readDepth(): number {
  const saved = parseInt(readStorage(DEPTH_KEY) || '', 10);
  return [12, 16, 20].includes(saved) ? saved : 16;
}

function monthLabel(archiveUrl?: string): string {
  if (!archiveUrl) return '';
  const [year, month] = archiveUrl.split('/').slice(-2);
  const date = new Date(Date.UTC(parseInt(year, 10), parseInt(month, 10) - 1, 1));
  return Number.isNaN(date.getTime())
    ? `${year}/${month}`
    : date.toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** A game row from the searched player's point of view. */
const ChessComGameRow: React.FC<{
  game: ChessComGameSummary;
  username: string;
  disabled: boolean;
  onSelect: (orientation: 'white' | 'black') => void;
}> = ({ game, username, disabled, onSelect }) => {
  const isWhite = game.white.username.toLowerCase() === username.toLowerCase();
  const me = isWhite ? game.white : game.black;
  const opp = isWhite ? game.black : game.white;
  const outcome =
    game.finalResult === '1/2-1/2' ? 'draw' : (game.finalResult === '1-0') === isWhite ? 'win' : 'loss';
  const outcomeStyle = {
    win: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    loss: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
    draw: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  }[outcome];

  return (
    <button
      type="button"
      onClick={() => onSelect(isWhite ? 'white' : 'black')}
      disabled={disabled}
      className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl border border-slate-800 bg-slate-900 hover:border-emerald-500/60 hover:bg-slate-800/70 transition-colors cursor-pointer disabled:opacity-50 group"
    >
      <span
        className={`w-12 shrink-0 text-center text-[11px] font-bold uppercase rounded-md border py-1 ${outcomeStyle}`}
      >
        {outcome}
      </span>
      <span
        className={`w-3 h-3 rounded-full shrink-0 border border-slate-500 ${isWhite ? 'bg-[#f8fafc]' : 'bg-[#18181b]'}`}
        title={`You played ${isWhite ? 'White' : 'Black'}`}
      />
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold text-slate-100 truncate">
          vs {opp.username} <span className="font-normal text-slate-400">({opp.rating})</span>
        </span>
        <span className="block text-[11px] text-slate-400 truncate">
          <span className="capitalize">{game.time_class}</span> • {game.dateString} • you {me.rating}
        </span>
      </span>
      <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-500 shrink-0" />
    </button>
  );
};

export const GameImporter: React.FC<GameImporterProps> = ({ onAnalyze, isAnalyzing }) => {
  const [tab, setTab] = useState<Tab>('chesscom');
  const [depth, setDepth] = useState<number>(readDepth);
  const [showSettings, setShowSettings] = useState(false);

  // Chess.com
  const [username, setUsername] = useState(() => readStorage(USERNAME_KEY) || '');
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [archives, setArchives] = useState<PlayerArchivesResult | null>(null);
  const [games, setGames] = useState<ChessComGameSummary[]>([]);
  const [archiveIndex, setArchiveIndex] = useState(-1);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const searchSeq = useRef(0);

  // Paste / upload
  const [pastedPgn, setPastedPgn] = useState('');
  const [allowUnfinished, setAllowUnfinished] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const analyze = (pgn: string, opts: { allowUnfinished?: boolean; orientation?: 'white' | 'black' } = {}) =>
    onAnalyze({ pgn, depth, allowUnfinished: !!opts.allowUnfinished, orientation: opts.orientation });

  const changeDepth = (value: number) => {
    setDepth(value);
    writeStorage(DEPTH_KEY, String(value));
  };

  const searchChessCom = async (name = username) => {
    const clean = name.trim();
    if (!clean) return;
    const seq = ++searchSeq.current;
    setIsSearching(true);
    setFetchError(null);
    setArchives(null);
    setGames([]);
    try {
      const result = await fetchUserLatestArchive(clean);
      if (seq !== searchSeq.current) return;
      setArchives(result);
      setGames(result.latestMonthGames);
      setArchiveIndex(result.loadedArchiveIndex);
      writeStorage(USERNAME_KEY, clean);
      if (result.archives.length === 0) {
        setFetchError(`"${result.username}" hasn't played any games on Chess.com yet.`);
      } else if (result.latestMonthGames.length === 0) {
        setFetchError(`No finished games in recent months. Try loading older months below.`);
      }
    } catch (err: unknown) {
      if (seq !== searchSeq.current) return;
      setFetchError(err instanceof Error ? err.message : String(err));
    } finally {
      if (seq === searchSeq.current) setIsSearching(false);
    }
  };

  // Returning users see their latest games straight away.
  useEffect(() => {
    if (username.trim()) void searchChessCom(username);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadOlder = async () => {
    if (!archives || archiveIndex <= 0) return;
    const nextIdx = archiveIndex - 1;
    setIsLoadingOlder(true);
    setFetchError(null);
    try {
      const older = await fetchMonthArchive(archives.archives[nextIdx]);
      setGames((prev) => [...prev, ...older]);
      setArchiveIndex(nextIdx);
      if (older.length === 0) setFetchError(`No finished games in ${monthLabel(archives.archives[nextIdx])}.`);
    } catch (err: unknown) {
      setFetchError(`Couldn't load older games: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsLoadingOlder(false);
    }
  };

  const forgetUser = () => {
    searchSeq.current++;
    writeStorage(USERNAME_KEY, null);
    setUsername('');
    setArchives(null);
    setGames([]);
    setFetchError(null);
    setIsSearching(false);
  };

  const readPgnFile = (file: File) => {
    setFileError(null);
    if (file.size > 5 * 1024 * 1024) {
      setFileError('That file is too large (max 5 MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string' && content.trim()) analyze(content, { allowUnfinished });
      else setFileError('The selected file is empty.');
    };
    reader.onerror = () => setFileError('Could not read the selected file.');
    reader.readAsText(file);
  };

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'chesscom', label: 'Chess.com', icon: <User className="w-4 h-4" /> },
    { id: 'paste', label: 'Paste PGN', icon: <FileText className="w-4 h-4" /> },
    { id: 'upload', label: 'Upload', icon: <UploadCloud className="w-4 h-4" /> },
    { id: 'samples', label: 'Samples', icon: <Sparkles className="w-4 h-4" /> },
  ];

  const loadedFrom = archives ? monthLabel(archives.archives[Math.max(0, archiveIndex)]) : '';

  return (
    <div className="flex flex-col gap-4">
      {/* Source tabs */}
      <div role="tablist" className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 rounded-lg font-semibold transition-colors cursor-pointer ${
              tab === t.id ? 'bg-slate-800 text-slate-50 shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Chess.com */}
      {tab === 'chesscom' && (
        <div className="flex flex-col gap-3">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void searchChessCom();
            }}
          >
            <div className="relative flex-1">
              <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Your Chess.com username"
                aria-label="Chess.com username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 pl-9 pr-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-2 focus:outline-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={isSearching || !username.trim()}
              className="px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>Find games</span>
            </button>
          </form>

          {fetchError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{fetchError}</span>
            </div>
          )}

          {isSearching && (
            <div className="flex flex-col gap-2" aria-label="Loading games">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-[58px] rounded-xl bg-slate-900 border border-slate-800 animate-pulse" />
              ))}
            </div>
          )}

          {!isSearching && archives && archives.archives.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                <span>
                  <strong className="text-slate-200">{archives.username}</strong> • {games.length} games
                  {loadedFrom && <> since {loadedFrom}</>}
                </span>
                <button type="button" onClick={forgetUser} className="hover:text-slate-200 underline-offset-2 hover:underline cursor-pointer">
                  Not you?
                </button>
              </div>
              <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pr-1">
                {games.map((g, idx) => (
                  <ChessComGameRow
                    key={g.url || idx}
                    game={g}
                    username={archives.username}
                    disabled={isAnalyzing}
                    onSelect={(orientation) => analyze(g.pgn, { allowUnfinished: true, orientation })}
                  />
                ))}
                {archiveIndex > 0 && (
                  <button
                    type="button"
                    onClick={loadOlder}
                    disabled={isLoadingOlder}
                    className="w-full py-2.5 rounded-xl border border-dashed border-slate-700 text-xs font-semibold text-slate-300 hover:border-emerald-500/60 hover:text-slate-100 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isLoadingOlder ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    <span>Load {monthLabel(archives.archives[archiveIndex - 1])}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {!isSearching && !archives && !fetchError && (
            <p className="text-xs text-slate-400 px-1">
              Enter your username to see your recent finished games. Only public game data is used, and
              your username is remembered on this device.
            </p>
          )}
        </div>
      )}

      {/* Paste PGN */}
      {tab === 'paste' && (
        <div className="flex flex-col gap-3">
          <textarea
            value={pastedPgn}
            onChange={(e) => setPastedPgn(e.target.value)}
            placeholder={'Paste a PGN, e.g.\n[White "You"]\n[Black "Opponent"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 ...'}
            aria-label="PGN text"
            rows={8}
            className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs font-mono text-slate-200 placeholder:text-slate-500 focus:outline-2 focus:outline-emerald-500"
          />
          <label className="flex items-start gap-2 text-xs text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={allowUnfinished}
              onChange={(e) => setAllowUnfinished(e.target.checked)}
              className="mt-0.5 accent-emerald-600"
            />
            <span>This is a finished offline game or study without a result (allows result "*").</span>
          </label>
          <button
            type="button"
            onClick={() => analyze(pastedPgn, { allowUnfinished })}
            disabled={!pastedPgn.trim() || isAnalyzing}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm disabled:opacity-40 cursor-pointer"
          >
            Review game
          </button>
        </div>
      )}

      {/* Upload */}
      {tab === 'upload' && (
        <div className="flex flex-col gap-3">
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) readPgnFile(file);
            }}
            className={`p-8 rounded-2xl border-2 border-dashed bg-slate-950/60 cursor-pointer transition-colors flex flex-col items-center text-center gap-2 ${
              isDragOver ? 'border-emerald-500' : 'border-slate-700 hover:border-emerald-500/70'
            }`}
          >
            <UploadCloud className="w-9 h-9 text-slate-500" />
            <span className="font-semibold text-sm text-slate-200">Choose a .pgn file or drop it here</span>
            <span className="text-xs text-slate-500">The first game in the file is reviewed</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pgn,.txt,application/x-chess-pgn,text/plain"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) readPgnFile(file);
              }}
              className="hidden"
            />
          </div>
          {fileError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{fileError}</span>
            </div>
          )}
        </div>
      )}

      {/* Samples */}
      {tab === 'samples' && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-slate-400 px-1">No game handy? Try the review on a famous game.</p>
          {SAMPLE_GAMES.map((game) => (
            <button
              type="button"
              key={game.id}
              onClick={() => analyze(game.pgn, { allowUnfinished: true })}
              disabled={isAnalyzing}
              className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl border border-slate-800 bg-slate-900 hover:border-emerald-500/60 hover:bg-slate-800/70 transition-colors cursor-pointer disabled:opacity-50 group"
            >
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-slate-100 truncate">{game.title}</span>
                <span className="block text-[11px] text-slate-400 truncate">
                  {game.year} • {game.result}
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-500 shrink-0" />
            </button>
          ))}
        </div>
      )}

      {/* Analysis strength */}
      <div className="border-t border-slate-800 pt-3">
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          aria-expanded={showSettings}
          className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>
            Analysis strength: <strong className="text-slate-200">{DEPTH_OPTIONS.find((o) => o.value === depth)?.label ?? `Depth ${depth}`}</strong>
          </span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showSettings ? 'rotate-180' : ''}`} />
        </button>
        {showSettings && (
          <div className="grid grid-cols-3 gap-2 mt-2">
            {DEPTH_OPTIONS.map((o) => (
              <button
                type="button"
                key={o.value}
                onClick={() => changeDepth(o.value)}
                aria-pressed={depth === o.value}
                className={`rounded-xl border px-2 py-2 text-left cursor-pointer transition-colors ${
                  depth === o.value ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-800 hover:border-slate-600'
                }`}
              >
                <span className="block text-xs font-semibold text-slate-100">{o.label}</span>
                <span className="block text-[10px] text-slate-400">
                  depth {o.value} • {o.hint}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
