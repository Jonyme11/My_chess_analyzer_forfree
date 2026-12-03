import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  Clock,
  FileText,
  Globe,
  Loader2,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { SAMPLE_GAMES, SampleGame } from '../data/sampleGames';
import {
  ChessComGameSummary,
  fetchMonthArchive,
  fetchUserLatestArchive,
  PlayerArchivesResult,
} from '../services/chessComApi';

export interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAnalyzePgn: (pgn: string, depth: number, allowUnfinished?: boolean) => void;
  isAnalyzing: boolean;
  defaultDepth?: number;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  onAnalyzePgn,
  isAnalyzing,
  defaultDepth = 14,
}) => {
  const [activeTab, setActiveTab] = useState<'sample' | 'paste' | 'upload' | 'chesscom'>('sample');
  const [pastedPgn, setPastedPgn] = useState('');
  const [depth, setDepth] = useState<number>(defaultDepth);
  const [allowUnfinished, setAllowUnfinished] = useState(false);

  // Chess.com fetch state
  const [username, setUsername] = useState('');
  const [isSearchingUser, setIsSearchingUser] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [userStepProgress, setUserStepProgress] = useState('');
  const [loadedArchivesResult, setLoadedArchivesResult] = useState<PlayerArchivesResult | null>(null);
  const [gamesList, setGamesList] = useState<ChessComGameSummary[]>([]);
  const [currentArchiveIndex, setCurrentArchiveIndex] = useState<number>(-1);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const readPgnFile = (file: File) => {
    setFileError(null);
    if (file.size > 5 * 1024 * 1024) {
      setFileError('That file is too large (max 5 MB). Only the first game of a PGN file is reviewed.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string' && content.trim()) {
        onAnalyzePgn(content, depth, allowUnfinished);
      } else {
        setFileError('The selected file is empty.');
      }
    };
    reader.onerror = () => setFileError('Could not read the selected file.');
    reader.readAsText(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset so choosing the same file again still triggers onChange.
    e.target.value = '';
    if (file) readPgnFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) readPgnFile(file);
  };

  const handleSearchChessCom = async () => {
    if (!username.trim()) return;
    setIsSearchingUser(true);
    setFetchError(null);
    setLoadedArchivesResult(null);
    setGamesList([]);
    setUserStepProgress('Fetching archive list...');

    try {
      const result = await fetchUserLatestArchive(username, (step) => {
        setUserStepProgress(step);
      });

      setLoadedArchivesResult(result);
      setGamesList(result.latestMonthGames);
      setCurrentArchiveIndex(result.loadedArchiveIndex);

      if (result.archives.length === 0) {
        setFetchError(`"${result.username}" has no games on Chess.com yet.`);
      } else if (result.latestMonthGames.length === 0) {
        setFetchError(
          `No finished standard games found in recent months for "${result.username}". Try loading older months.`
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setFetchError(msg);
    } finally {
      setIsSearchingUser(false);
      setUserStepProgress('');
    }
  };

  const handleLoadOlderGames = async () => {
    if (!loadedArchivesResult || currentArchiveIndex <= 0) return;
    const nextIdx = currentArchiveIndex - 1;
    const olderArchiveUrl = loadedArchivesResult.archives[nextIdx];
    if (!olderArchiveUrl) return;

    setIsLoadingOlder(true);
    setFetchError(null);
    try {
      const olderGames = await fetchMonthArchive(olderArchiveUrl, (step) => {
        setUserStepProgress(step);
      });

      setGamesList((prev) => [...prev, ...olderGames]);
      setCurrentArchiveIndex(nextIdx);
      if (olderGames.length === 0) {
        setFetchError(`No finished standard games in ${olderArchiveUrl.split('/').slice(-2).join('/')}.`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setFetchError(`Could not load older archive: ${msg}`);
    } finally {
      setIsLoadingOlder(false);
      setUserStepProgress('');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import chess game"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex flex-col w-full max-w-xl max-h-[90vh] rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/90">
          <div>
            <h2 className="text-base font-bold text-slate-50 flex items-center gap-2">
              <span>Import Chess Game</span>
              <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Stockfish 19 Review
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Review any finished game with local on-device Stockfish analysis
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1 text-slate-400 hover:text-slate-50 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 p-1.5 gap-1 text-xs">
          <button
            onClick={() => setActiveTab('sample')}
            className={`flex-1 py-1.5 px-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'sample'
                ? 'bg-slate-800 text-slate-50 shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Sample</span>
          </button>
          <button
            onClick={() => setActiveTab('paste')}
            className={`flex-1 py-1.5 px-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'paste'
                ? 'bg-slate-800 text-slate-50 shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-emerald-400" />
            <span>Paste PGN</span>
          </button>
          <button
            onClick={() => setActiveTab('upload')}
            className={`flex-1 py-1.5 px-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'upload'
                ? 'bg-slate-800 text-slate-50 shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5 text-sky-400" />
            <span>Upload .pgn</span>
          </button>
          <button
            onClick={() => setActiveTab('chesscom')}
            className={`flex-1 py-1.5 px-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'chesscom'
                ? 'bg-slate-800 text-slate-50 shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-purple-400" />
            <span>Chess.com</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Depth selector */}
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/50 border border-slate-700/50 text-xs">
            <div>
              <span className="font-semibold text-slate-200">Engine Depth</span>
              <p className="text-[11px] text-slate-400">Higher is stronger but slower. 14 is a good default on phones</p>
            </div>
            <select
              value={depth}
              onChange={(e) => setDepth(parseInt(e.target.value, 10))}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 text-xs font-mono focus:outline-emerald-500"
            >
              <option value={10}>Depth 10 (Fastest)</option>
              <option value={12}>Depth 12 (Fast)</option>
              <option value={14}>Depth 14 (Balanced - Default)</option>
              <option value={16}>Depth 16 (Precise)</option>
              <option value={18}>Depth 18 (Deep)</option>
              <option value={20}>Depth 20 (Master)</option>
            </select>
          </div>

          {/* TAB 1: Sample Classic Games */}
          {activeTab === 'sample' && (
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-slate-400">
                Choose an iconic game to immediately test the review engine:
              </div>
              <div className="grid gap-2.5">
                {SAMPLE_GAMES.map((game) => (
                  <button
                    type="button"
                    key={game.id}
                    onClick={() => onAnalyzePgn(game.pgn, depth, true)}
                    disabled={isAnalyzing}
                    className="text-left p-3 rounded-xl bg-slate-800/60 border border-slate-700 hover:border-emerald-500/70 hover:bg-slate-800 cursor-pointer transition-all flex flex-col gap-1 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-slate-50 group-hover:text-emerald-400 transition-colors">
                        {game.title}
                      </span>
                      <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-900 text-slate-300">
                        {game.result}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2">
                      <span>{game.white} vs {game.black}</span>
                      <span>•</span>
                      <span>{game.year}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                      {game.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: Paste PGN */}
          {activeTab === 'paste' && (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-300">
                Paste PGN Text
              </label>
              <textarea
                value={pastedPgn}
                onChange={(e) => setPastedPgn(e.target.value)}
                placeholder="[Event &quot;FIDE World Championship&quot;]&#10;[Result &quot;1-0&quot;]&#10;&#10;1. e4 e5 2. Nf3 Nc6..."
                rows={8}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs font-mono text-slate-200 placeholder:text-slate-600 focus:outline-emerald-500"
              />

              <label className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowUnfinished}
                  onChange={(e) => setAllowUnfinished(e.target.checked)}
                  className="mt-0.5 rounded border-slate-700 text-emerald-500 focus:ring-emerald-500"
                />
                <span>
                  Game is a finished study or offline game (permits result <code className="text-emerald-400 font-mono">*</code>).
                </span>
              </label>

              <button
                onClick={() => onAnalyzePgn(pastedPgn, depth, allowUnfinished)}
                disabled={!pastedPgn.trim() || isAnalyzing}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors disabled:opacity-40 cursor-pointer"
              >
                Start Game Review
              </button>
            </div>
          )}

          {/* TAB 3: Upload .pgn */}
          {activeTab === 'upload' && (
            <div className="space-y-4">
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
                onDrop={handleDrop}
                className={`p-8 rounded-2xl border-2 border-dashed hover:border-emerald-500/80 bg-slate-950/50 hover:bg-slate-900/50 cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-2 group ${
                  isDragOver ? 'border-emerald-500' : 'border-slate-700'
                }`}
              >
                <UploadCloud className="w-10 h-10 text-slate-500 group-hover:text-emerald-400 transition-colors" />
                <span className="font-semibold text-xs text-slate-200">
                  Click to browse or drop a .pgn file here
                </span>
                <span className="text-[11px] text-slate-500">
                  Standard chess game files (.pgn, .txt)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pgn,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>

              {fileError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{fileError}</span>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-700/50 text-[11px] text-slate-400 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  All PGN files are parsed and evaluated strictly on-device inside your browser. No files are ever sent to any remote server.
                </span>
              </div>
            </div>
          )}

          {/* TAB 4: Fast Chess.com Importer (Latest Month First + Skeleton + Load Older) */}
          {activeTab === 'chesscom' && (
            <div className="space-y-3">
              <div className="text-xs text-slate-400">
                Load recent finished games for any public Chess.com account:
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearchChessCom()}
                  placeholder="e.g. magnuscarlsen, hikaru"
                  className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-emerald-500"
                />
                <button
                  onClick={handleSearchChessCom}
                  disabled={isSearchingUser || !username.trim()}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  {isSearchingUser ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Loading...</span>
                    </>
                  ) : (
                    <span>Search</span>
                  )}
                </button>
              </div>

              {/* Progress message */}
              {userStepProgress && (
                <div className="flex items-center gap-2 text-xs text-purple-400 font-mono animate-pulse">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>{userStepProgress}</span>
                </div>
              )}

              {/* Error message */}
              {fetchError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{fetchError}</span>
                </div>
              )}

              {/* Loading Skeleton while initial month is loading */}
              {isSearchingUser && (
                <div className="space-y-2 py-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 animate-pulse space-y-2">
                      <div className="h-3 bg-slate-700/60 rounded w-3/4" />
                      <div className="h-2.5 bg-slate-700/40 rounded w-1/3" />
                    </div>
                  ))}
                </div>
              )}

              {/* Loaded Games List */}
              {!isSearchingUser && loadedArchivesResult && loadedArchivesResult.archives.length > 0 && (
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  <div className="flex items-center justify-between text-xs text-slate-400 px-1 font-semibold">
                    <span>
                      {loadedArchivesResult.username} • {gamesList.length} finished games
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      Since {loadedArchivesResult.archives[Math.max(0, currentArchiveIndex)]?.split('/').slice(-2).join('/')}
                    </span>
                  </div>

                  {gamesList.map((g, idx) => (
                    <button
                      type="button"
                      key={g.url || idx}
                      onClick={() => onAnalyzePgn(g.pgn, depth, true)}
                      disabled={isAnalyzing}
                      className="w-full text-left p-2.5 rounded-xl bg-slate-800/60 border border-slate-700 hover:border-purple-500/80 hover:bg-slate-800 cursor-pointer transition-all flex items-center justify-between text-xs group"
                    >
                      <div className="flex flex-col gap-0.5">
                        <div className="font-semibold text-slate-200 group-hover:text-purple-300 transition-colors">
                          {g.white.username} ({g.white.rating}) vs {g.black.username} ({g.black.rating})
                        </div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-2">
                          <span className="capitalize">{g.time_class}</span>
                          <span>•</span>
                          <span>{g.dateString}</span>
                        </div>
                      </div>
                      <div className="font-mono font-bold px-2 py-0.5 rounded bg-slate-900 text-slate-300 shrink-0">
                        {g.finalResult}
                      </div>
                    </button>
                  ))}

                  {/* Load Older Games Button */}
                  {currentArchiveIndex > 0 && (
                    <button
                      onClick={handleLoadOlderGames}
                      disabled={isLoadingOlder}
                      className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-purple-500 dark:text-purple-300 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-2"
                    >
                      {isLoadingOlder ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Loading previous month...</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-3.5 h-3.5" />
                          <span>
                            Load older games ({loadedArchivesResult.archives[currentArchiveIndex - 1]?.split('/').slice(-2).join('/')})
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}

              <div className="text-[10px] text-slate-500 italic">
                * Respects Chess.com public API terms. Cached in IndexedDB. Analysis begins only after selecting a game.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
