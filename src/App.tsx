import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Compass,
  Info,
  ListOrdered,
  Moon,
  PlusCircle,
  Share2,
  Shield,
  Sparkles,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { AnalysisProgress, analyzeGame } from './analysis/gameAnalyzer';
import { GameReviewResult } from './analysis/types';
import { AboutModal } from './components/AboutModal';
import { ChessBoard } from './components/ChessBoard';
import { ClassificationBadge } from './components/ClassificationBadge';
import { EvalBar } from './components/EvalBar';
import { EvalGraph } from './components/EvalGraph';
import { ExportModal } from './components/ExportModal';
import { FirstRunNoticeModal } from './components/FirstRunNoticeModal';
import { ImportModal } from './components/ImportModal';
import { KeyMoments } from './components/KeyMoments';
import { MoveList } from './components/MoveList';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlayerStatsCard } from './components/PlayerStatsCard';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReviewControls } from './components/ReviewControls';
import { getInitialReview } from './data/preloadedReview';
import { SAMPLE_GAMES } from './data/sampleGames';
import { EngineStatus, stockfish } from './engine/stockfishService';

const THEME_KEY = 'review_lens_theme';
const FIRST_RUN_KEY = 'review_lens_first_run_accepted';

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage may be unavailable (private mode, blocked site data); the app still works.
  }
}

function getInitialDarkMode(): boolean {
  const saved = readStorage(THEME_KEY);
  if (saved === 'dark') return true;
  if (saved === 'light') return false;
  return typeof window.matchMedia === 'function'
    ? !window.matchMedia('(prefers-color-scheme: light)').matches
    : true;
}

export default function App() {
  // Start with an illustrative demo review so the UI isn't empty; it is clearly labelled
  // as demo data and the user can run real Stockfish analysis on it in one tap.
  const [reviewResult, setReviewResult] = useState<GameReviewResult | null>(getInitialReview);
  const [isDemoReview, setIsDemoReview] = useState(true);
  const [currentPly, setCurrentPly] = useState<number>(0);
  const [boardOrientation, setBoardOrientation] = useState<'white' | 'black'>('white');
  const [showBestMoveArrow, setShowBestMoveArrow] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [isFirstRunNoticeOpen, setIsFirstRunNoticeOpen] = useState(
    () => readStorage(FIRST_RUN_KEY) !== 'true'
  );
  const [isDarkMode, setIsDarkMode] = useState(getInitialDarkMode);

  // Autoplay state - stopped on move tap, pause, or end of game
  const [isPlaying, setIsPlaying] = useState(false);

  // Engine status indicator state
  const [engineStatus, setEngineStatus] = useState<EngineStatus>(stockfish.getStatus());
  const [engineError, setEngineError] = useState<string | null>(stockfish.getLastError());

  // Active side tab
  const [activeTab, setActiveTab] = useState<'moves' | 'stats' | 'moments'>('moves');

  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<AnalysisProgress | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  /** Incremented for every analysis start/cancel so stale runs can't overwrite newer state. */
  const analysisRunRef = useRef(0);

  const isAnyModalOpen =
    isImportModalOpen ||
    isExportModalOpen ||
    isPrivacyModalOpen ||
    isAboutModalOpen ||
    isFirstRunNoticeOpen ||
    isAnalyzing;

  // Listen to engine status changes
  useEffect(() => {
    return stockfish.onStatusChange((status, error) => {
      setEngineStatus(status);
      setEngineError(error || null);
    });
  }, []);

  // Sync theme with dark class on <html> and remember the choice
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDarkMode);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', isDarkMode ? '#0f172a' : '#f8fafc');
  }, [isDarkMode]);

  const toggleTheme = () => {
    setIsDarkMode((prev) => {
      writeStorage(THEME_KEY, prev ? 'light' : 'dark');
      return !prev;
    });
  };

  const handleAcceptFirstRunNotice = () => {
    writeStorage(FIRST_RUN_KEY, 'true');
    setIsFirstRunNoticeOpen(false);
  };

  const handleAnalyzePgn = async (pgn: string, depth = 14, allowUnfinished = false) => {
    // Cancel any previous job immediately so the worker is free for this one
    stockfish.cancelAnalysis();
    const runId = ++analysisRunRef.current;

    setIsPlaying(false);
    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisProgress({
      currentPly: 0,
      totalPlies: 0,
      percentage: 1,
      status: 'parsing',
      depth,
    });
    setIsImportModalOpen(false);

    try {
      const result = await analyzeGame(pgn, {
        depth,
        allowStudyOrUnfinished: allowUnfinished,
        onProgress: (progress) => {
          if (analysisRunRef.current === runId) setAnalysisProgress(progress);
        },
      });

      if (analysisRunRef.current !== runId) return;
      setReviewResult(result);
      setIsDemoReview(false);
      setCurrentPly(0);
      setBoardOrientation('white');
      setActiveTab('moves');
    } catch (err: unknown) {
      if (analysisRunRef.current !== runId) return;
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('cancelled')) {
        setAnalysisError(msg);
      }
    } finally {
      if (analysisRunRef.current === runId) {
        setIsAnalyzing(false);
        setAnalysisProgress(null);
      }
    }
  };

  const handleCancelAnalysis = () => {
    analysisRunRef.current++;
    stockfish.cancelAnalysis();
    setIsAnalyzing(false);
    setAnalysisProgress(null);
  };

  const handleRetryEngine = () => {
    stockfish.restart().catch(() => {
      // The status listener surfaces the error.
    });
  };

  const totalPlies = reviewResult?.totalPlies ?? 0;

  const selectPly = useCallback(
    (ply: number) => {
      setCurrentPly(Math.max(0, Math.min(totalPlies, ply)));
    },
    [totalPlies]
  );

  const userSelectPly = useCallback(
    (ply: number) => {
      setIsPlaying(false);
      selectPly(ply);
    },
    [selectPly]
  );

  const stopPlay = useCallback(() => setIsPlaying(false), []);
  const togglePlay = useCallback(() => {
    // Restart from the beginning if play is pressed at the end of the game.
    if (!isPlaying && currentPly >= totalPlies) setCurrentPly(0);
    setIsPlaying(!isPlaying);
  }, [isPlaying, currentPly, totalPlies]);

  // Derive current FEN and move
  const currentMove =
    reviewResult && currentPly > 0 ? reviewResult.moves[currentPly - 1] ?? null : null;

  const currentFen = currentMove
    ? currentMove.fenAfter
    : reviewResult?.evaluations[0]?.fen ||
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const currentEval = reviewResult?.evaluations[currentPly] ?? null;

  const lastMoveHighlight = currentMove ? { from: currentMove.from, to: currentMove.to } : null;

  const showBestMoveHint =
    !!currentMove?.bestMoveSan &&
    !!currentMove.bestMoveUci &&
    currentMove.bestMoveUci !== currentMove.uci &&
    currentMove.classification !== 'book';

  const headerButtonClass =
    'p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer';

  const tabClass = (tab: typeof activeTab) =>
    `flex-1 py-1.5 px-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
      activeTab === tab ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
    }`;

  const metaParts = reviewResult
    ? [reviewResult.headers.Event, reviewResult.headers.Date?.replace(/\.\?\?/g, '')].filter(Boolean)
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b backdrop-blur-md px-3 sm:px-6 py-2.5 transition-colors bg-slate-900/90 border-slate-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          {/* Logo & App Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 p-1 flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
              <Compass className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-black text-sm sm:text-base tracking-tight leading-none">
                  Review Lens
                </h1>
                {/* Mandatory Disclaimer Badge */}
                <span className="hidden md:inline text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30 whitespace-nowrap">
                  Approximation, not chess.com
                </span>
              </div>
              <p className="text-[10px] text-slate-400 hidden sm:block truncate">
                On-device post-game analysis & accuracy powered by Stockfish WASM
              </p>
            </div>
          </div>

          {/* Action Buttons & Engine Status */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {engineStatus === 'loading' && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-500 text-xs font-mono select-none"
                title="Stockfish WASM engine is loading in a Web Worker..."
              >
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span className="hidden sm:inline">Engine: loading</span>
              </div>
            )}
            {engineStatus === 'ready' && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs font-mono select-none"
                title="Stockfish 19 WASM engine is ready"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="hidden sm:inline">Engine: ready</span>
              </div>
            )}
            {engineStatus === 'error' && (
              <button
                onClick={handleRetryEngine}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-500 text-xs font-mono hover:bg-rose-500/25 transition-colors cursor-pointer"
                title={engineError || 'Stockfish worker failed. Tap to retry.'}
              >
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span className="hidden sm:inline">Engine error (retry)</span>
                <span className="sm:hidden">Retry</span>
              </button>
            )}

            <PWAInstallButton />

            {/* Export Summary Button */}
            <button
              onClick={() => setIsExportModalOpen(true)}
              disabled={!reviewResult}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-40 border-slate-700 bg-slate-800/90 hover:bg-slate-700 text-slate-200"
              title="Export game summary, PGN, or JSON"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>Export</span>
            </button>

            {/* Import Game Button */}
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>
                Import<span className="hidden sm:inline"> Game</span>
              </span>
            </button>

            {/* Light / Dark Mode Toggle */}
            <button
              onClick={toggleTheme}
              className={headerButtonClass}
              title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setIsPrivacyModalOpen(true)}
              className={`${headerButtonClass} hidden sm:block`}
              title="Privacy Policy (100% on-device)"
              aria-label="Privacy policy"
            >
              <Shield className="w-4 h-4" />
            </button>

            <button
              onClick={() => setIsAboutModalOpen(true)}
              className={headerButtonClass}
              title="About & Stockfish GPLv3 License"
              aria-label="About"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Analysis In-Progress Modal */}
      {isAnalyzing && analysisProgress && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Analysis in progress"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl text-slate-100 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center animate-pulse">
              <Zap className="w-6 h-6" />
            </div>

            <div>
              <h3 className="font-bold text-sm">
                {engineStatus === 'loading' ? 'Starting Stockfish…' : 'Evaluating Game with Stockfish'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Depth {analysisProgress.depth} • {analysisProgress.currentMoveSan || 'Analyzing lines...'}
              </p>
            </div>

            {/* Progress bar */}
            <div className="space-y-1.5">
              <div
                className="h-2.5 w-full bg-slate-800 rounded-full overflow-hidden"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={analysisProgress.percentage}
              >
                <div
                  className="h-full bg-emerald-500 transition-all duration-300 ease-out rounded-full"
                  style={{ width: `${Math.max(4, analysisProgress.percentage)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-slate-400">
                <span>{analysisProgress.percentage}% complete</span>
                {analysisProgress.totalPlies > 0 && (
                  <span>
                    {analysisProgress.currentPly} / {analysisProgress.totalPlies} positions
                  </span>
                )}
              </div>
            </div>

            <button
              onClick={handleCancelAnalysis}
              className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-slate-50 text-xs font-medium transition-colors cursor-pointer"
            >
              Cancel Analysis
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5 flex flex-col gap-4">
        {/* Error banner if present */}
        {analysisError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{analysisError}</span>
            </div>
            <button
              onClick={() => setAnalysisError(null)}
              className="p-1 hover:opacity-70 rounded-md cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Demo data notice */}
        {reviewResult && isDemoReview && (
          <div className="no-print p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              <strong>Demo review:</strong> the evaluations and labels below are illustrative, not
              real engine output. Run Stockfish on this game or import your own.
            </span>
            <button
              onClick={() => handleAnalyzePgn(SAMPLE_GAMES[0].pgn, 14, true)}
              disabled={isAnalyzing || engineStatus === 'error'}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-colors cursor-pointer disabled:opacity-40"
            >
              Analyze with Stockfish
            </button>
          </div>
        )}

        {/* Game Title & Metadata Bar */}
        {reviewResult && (
          <div className="p-3 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs transition-colors bg-slate-900 border-slate-800">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="font-bold text-sm text-slate-50 break-words">
                {reviewResult.headers.White}
                {reviewResult.headers.WhiteElo ? ` (${reviewResult.headers.WhiteElo})` : ''} vs{' '}
                {reviewResult.headers.Black}
                {reviewResult.headers.BlackElo ? ` (${reviewResult.headers.BlackElo})` : ''}
              </span>
              <span className="font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                {reviewResult.headers.Result}
              </span>
              {metaParts.length > 0 && <span className="text-slate-400">{metaParts.join(' • ')}</span>}
            </div>

            <div className="flex items-center gap-2 text-slate-400 min-w-0">
              <span className="font-semibold text-slate-200 truncate">{reviewResult.openingName}</span>
              {reviewResult.eco && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                  {reviewResult.eco}
                </span>
              )}
              <button
                onClick={() => setIsExportModalOpen(true)}
                className="ml-1 p-1 hover:text-emerald-500 transition-colors cursor-pointer no-print"
                title="Export Game Summary"
                aria-label="Export game summary"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Board, EvalBar, Controls & Graph */}
          <div className="lg:col-span-7 flex flex-col items-center gap-3 w-full min-w-0">
            {/* Board + eval bar. Sticky on mobile so it stays visible while scrolling the move list. */}
            <div className="sticky top-[53px] lg:static z-30 w-full max-w-[520px] flex items-stretch justify-center gap-2 sm:gap-3 py-1.5 bg-slate-950/95 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none">
              <div className="shrink-0 flex">
                <EvalBar evaluation={currentEval} orientation={boardOrientation} />
              </div>

              <div className="flex-1 min-w-0">
                <ChessBoard
                  fen={currentFen}
                  orientation={boardOrientation}
                  lastMove={lastMoveHighlight}
                  lastMoveClassification={currentMove?.classification}
                  previousFen={currentMove?.fenBefore}
                  bestMoveUci={currentEval?.bestMoveUci}
                  showBestMoveArrow={showBestMoveArrow}
                  onSwipeNext={() => userSelectPly(currentPly + 1)}
                  onSwipePrev={() => userSelectPly(currentPly - 1)}
                />
              </div>
            </div>

            {/* Current Move Detail Banner */}
            {currentMove && (
              <div className="w-full max-w-[520px] p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs transition-colors bg-slate-900 border-slate-800">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-bold text-sm">
                    {currentMove.moveNumber}.{currentMove.turn === 'w' ? '' : '..'}
                    {currentMove.san}
                  </span>
                  <ClassificationBadge classification={currentMove.classification} size="sm" />
                </div>
                {showBestMoveHint && (
                  <div className="text-[11px] text-slate-400 shrink-0">
                    Best:{' '}
                    <span className="font-mono font-semibold text-emerald-500">
                      {currentMove.bestMoveSan}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Navigation Controls */}
            {reviewResult && (
              <ReviewControls
                currentPly={currentPly}
                totalPlies={reviewResult.totalPlies}
                onSelectPly={userSelectPly}
                onAutoAdvance={selectPly}
                orientation={boardOrientation}
                onFlipOrientation={() =>
                  setBoardOrientation((o) => (o === 'white' ? 'black' : 'white'))
                }
                showBestMoveArrow={showBestMoveArrow}
                onToggleBestMoveArrow={() => setShowBestMoveArrow((v) => !v)}
                isPlaying={isPlaying}
                onTogglePlay={togglePlay}
                onStopPlay={stopPlay}
                keyboardEnabled={!isAnyModalOpen}
              />
            )}

            {/* Evaluation Graph */}
            {reviewResult && (
              <div className="w-full max-w-[520px]">
                <EvalGraph
                  evaluations={reviewResult.evaluations}
                  moves={reviewResult.moves}
                  currentPly={currentPly}
                  onSelectPly={userSelectPly}
                />
              </div>
            )}
          </div>

          {/* Right Column: Move List, Accuracy Stats & Key Moments Tabs */}
          {reviewResult && (
            <div className="lg:col-span-5 flex flex-col gap-3 w-full min-w-0">
              <div
                role="tablist"
                className="no-print flex rounded-xl p-1 border gap-1 text-xs transition-colors bg-slate-900 border-slate-800"
              >
                <button role="tab" aria-selected={activeTab === 'moves'} onClick={() => setActiveTab('moves')} className={tabClass('moves')}>
                  <ListOrdered className="w-3.5 h-3.5" />
                  <span>Moves</span>
                </button>
                <button role="tab" aria-selected={activeTab === 'stats'} onClick={() => setActiveTab('stats')} className={tabClass('stats')}>
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>
                    <span className="hidden sm:inline">Accuracy & </span>Stats
                  </span>
                </button>
                <button role="tab" aria-selected={activeTab === 'moments'} onClick={() => setActiveTab('moments')} className={tabClass('moments')}>
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    Key<span className="hidden sm:inline"> Moments</span>
                  </span>
                </button>
              </div>

              {activeTab === 'moves' && (
                <MoveList
                  moves={reviewResult.moves}
                  currentPly={currentPly}
                  onSelectPly={userSelectPly}
                  startEvaluation={reviewResult.evaluations[0]}
                />
              )}

              {activeTab === 'stats' && (
                <div className="space-y-3">
                  <PlayerStatsCard review={reviewResult} />
                  <button
                    onClick={() => setIsExportModalOpen(true)}
                    className="no-print w-full py-2.5 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 hover:text-slate-50 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                  >
                    <Share2 className="w-4 h-4 text-emerald-500" />
                    <span>Export & Share Game Summary</span>
                  </button>
                </div>
              )}

              {activeTab === 'moments' && (
                <KeyMoments moves={reviewResult.moves} currentPly={currentPly} onSelectPly={userSelectPly} />
              )}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t py-4 px-4 text-center text-xs text-slate-500 transition-colors bg-slate-950 border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Review Lens • Client-Side Post-Game Analysis • Stockfish GPLv3</span>
          <div className="flex items-center gap-3">
            <button onClick={() => setIsAboutModalOpen(true)} className="hover:text-emerald-500 transition-colors cursor-pointer">
              Stockfish GPLv3
            </button>
            <span>•</span>
            <button onClick={() => setIsPrivacyModalOpen(true)} className="hover:text-emerald-500 transition-colors cursor-pointer">
              Privacy
            </button>
            <span>•</span>
            <span className="text-amber-600">Approximation, not chess.com</span>
          </div>
        </div>
      </footer>

      {/* Modals & Dialogs */}
      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onAnalyzePgn={handleAnalyzePgn}
        isAnalyzing={isAnalyzing}
      />

      <ExportModal isOpen={isExportModalOpen} onClose={() => setIsExportModalOpen(false)} review={reviewResult} />

      <FirstRunNoticeModal isOpen={isFirstRunNoticeOpen} onAccept={handleAcceptFirstRunNotice} />

      <PrivacyPolicyModal isOpen={isPrivacyModalOpen} onClose={() => setIsPrivacyModalOpen(false)} />

      <AboutModal isOpen={isAboutModalOpen} onClose={() => setIsAboutModalOpen(false)} />

      <OfflineIndicator />
    </div>
  );
}
