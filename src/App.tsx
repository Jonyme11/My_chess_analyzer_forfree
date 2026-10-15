import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileText,
  HelpCircle,
  Info,
  ListOrdered,
  Moon,
  PlusCircle,
  RotateCcw,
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
import { EngineStatus, stockfish } from './engine/stockfishService';

export default function App() {
  // Start with instant pre-evaluated classic review so the engine is completely idle and ready
  const [reviewResult, setReviewResult] = useState<GameReviewResult | null>(getInitialReview);
  const [currentPly, setCurrentPly] = useState<number>(0);
  const [boardOrientation, setBoardOrientation] = useState<'white' | 'black'>('white');
  const [showBestMoveArrow, setShowBestMoveArrow] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [isFirstRunNoticeOpen, setIsFirstRunNoticeOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);

  // Autoplay state - stopped on move tap, pause, or end of game
  const [isPlaying, setIsPlaying] = useState(false);

  // Engine status indicator state
  const [engineStatus, setEngineStatus] = useState<EngineStatus>(stockfish.getStatus());
  const [engineError, setEngineError] = useState<string | null>(stockfish.getLastError());

  // Active side tab for mobile/desktop
  const [activeTab, setActiveTab] = useState<'moves' | 'stats' | 'moments'>('moves');

  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<AnalysisProgress | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Listen to engine status changes
  useEffect(() => {
    return stockfish.onStatusChange((status, error) => {
      setEngineStatus(status);
      setEngineError(error || null);
    });
  }, []);

  // Check first-run notice
  useEffect(() => {
    const accepted = localStorage.getItem('review_lens_first_run_accepted');
    if (!accepted) {
      setIsFirstRunNoticeOpen(true);
    }
  }, []);

  // Sync theme with dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDarkMode]);

  const handleAcceptFirstRunNotice = () => {
    localStorage.setItem('review_lens_first_run_accepted', 'true');
    setIsFirstRunNoticeOpen(false);
  };

  const handleAnalyzePgn = async (pgn: string, depth = 14, allowUnfinished = false) => {
    // Cancel any previous job immediately so worker is clean
    stockfish.cancelAnalysis();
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
          setAnalysisProgress(progress);
        },
      });

      setReviewResult(result);
      setCurrentPly(0);
      setBoardOrientation('white');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('cancelled')) {
        setAnalysisError(msg);
      }
    } finally {
      setIsAnalyzing(false);
      setAnalysisProgress(null);
    }
  };

  const handleCancelAnalysis = () => {
    stockfish.cancelAnalysis();
    setIsAnalyzing(false);
    setAnalysisProgress(null);
  };

  // Derive current FEN and move
  const currentFen =
    reviewResult && currentPly > 0 && reviewResult.moves[currentPly - 1]
      ? reviewResult.moves[currentPly - 1].fenAfter
      : reviewResult?.evaluations[0]?.fen ||
        'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const currentMove =
    reviewResult && currentPly > 0 ? reviewResult.moves[currentPly - 1] : null;

  const currentEval =
    reviewResult && reviewResult.evaluations[currentPly]
      ? reviewResult.evaluations[currentPly]
      : null;

  const lastMoveHighlight = currentMove
    ? { from: currentMove.from, to: currentMove.to }
    : null;

  return (
    <div className={`min-h-screen flex flex-col ${isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'}`}>
      {/* Top Navigation Bar */}
      <header className={`sticky top-0 z-40 border-b backdrop-blur-md px-3 sm:px-6 py-2.5 transition-colors ${
        isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200'
      }`}>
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
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30 whitespace-nowrap">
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
            {/* Visible Engine Status Indicator */}
            {engineStatus === 'loading' && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-mono select-none"
                title="Stockfish WASM engine is loading in Web Worker..."
              >
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span className="hidden sm:inline">Engine: loading</span>
                <span className="sm:hidden">Engine...</span>
              </div>
            )}
            {engineStatus === 'ready' && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono select-none"
                title="Stockfish 19 WASM engine is ready"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="hidden sm:inline">Engine: ready</span>
                <span className="sm:hidden">Ready</span>
              </div>
            )}
            {engineStatus === 'error' && (
              <button
                onClick={() => stockfish.init()}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-mono hover:bg-rose-500/25 transition-colors cursor-pointer"
                title={engineError || 'Stockfish worker failed. Tap to retry.'}
              >
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span>Engine: error (retry)</span>
              </button>
            )}

            <PWAInstallButton />

            {/* Export Summary Button */}
            <button
              onClick={() => setIsExportModalOpen(true)}
              disabled={!reviewResult}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-40 ${
                isDarkMode
                  ? 'border-slate-700 bg-slate-800/90 hover:bg-slate-700 text-slate-200 hover:text-white'
                  : 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-black'
              }`}
              title="Export game summary, PGN, or JSON"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Export</span>
            </button>

            {/* Import Game Button */}
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Import Game</span>
            </button>

            {/* Light / Dark Mode Toggle */}
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                isDarkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                  : 'border-slate-300 bg-slate-200 text-slate-700 hover:text-black'
              }`}
              title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Privacy Modal */}
            <button
              onClick={() => setIsPrivacyModalOpen(true)}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                isDarkMode
                  ? 'border-slate-800 text-slate-400 hover:text-slate-200'
                  : 'border-slate-300 text-slate-600 hover:text-slate-900'
              }`}
              title="Privacy Policy (100% on-device)"
            >
              <Shield className="w-4 h-4" />
            </button>

            {/* About Modal */}
            <button
              onClick={() => setIsAboutModalOpen(true)}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                isDarkMode
                  ? 'border-slate-800 text-slate-400 hover:text-slate-200'
                  : 'border-slate-300 text-slate-600 hover:text-slate-900'
              }`}
              title="About & Stockfish GPLv3 License"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Analysis In-Progress Modal / Banner */}
      {isAnalyzing && analysisProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl text-slate-100 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center animate-pulse">
              <Zap className="w-6 h-6" />
            </div>

            <div>
              <h3 className="font-bold text-sm">Evaluating Game with Stockfish</h3>
              <p className="text-xs text-slate-400 mt-1">
                Depth {analysisProgress.depth} • {analysisProgress.currentMoveSan || 'Analyzing lines...'}
              </p>
            </div>

            {/* Progress bar */}
            <div className="space-y-1.5">
              <div className="h-2.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300 ease-out rounded-full"
                  style={{ width: `${Math.max(4, analysisProgress.percentage)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-slate-400">
                <span>{analysisProgress.percentage}% complete</span>
                <span>
                  {analysisProgress.currentPly} / {analysisProgress.totalPlies} positions
                </span>
              </div>
            </div>

            <button
              onClick={handleCancelAnalysis}
              className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium transition-colors"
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
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{analysisError}</span>
            </div>
            <button
              onClick={() => setAnalysisError(null)}
              className="p-1 hover:text-white rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Game Title & Metadata Bar */}
        {reviewResult && (
          <div className={`p-3 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs transition-colors ${
            isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm text-slate-100 dark:text-white">
                {reviewResult.headers.White} ({reviewResult.headers.WhiteElo || '?'}) vs{' '}
                {reviewResult.headers.Black} ({reviewResult.headers.BlackElo || '?'})
              </span>
              <span className="font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {reviewResult.headers.Result}
              </span>
              <span className="text-slate-400">
                {reviewResult.headers.Event || 'Casual Game'} ({reviewResult.headers.Date || '2026'})
              </span>
            </div>

            <div className="flex items-center gap-2 text-slate-400 shrink-0">
              <span className="font-semibold text-slate-200">{reviewResult.openingName}</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                {reviewResult.eco}
              </span>
              <button
                onClick={() => setIsExportModalOpen(true)}
                className="ml-1 p-1 hover:text-emerald-400 transition-colors"
                title="Export Game Summary"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Board, EvalBar, Controls & Graph (Cols 1-7) */}
          <div className="lg:col-span-7 flex flex-col items-center gap-3 w-full">
            {/* Board and Vertical Eval Bar Container - Sticky on mobile so it stays visible while scrolling moves below */}
            <div className="sticky top-[49px] z-30 w-full flex items-center justify-center gap-2.5 sm:gap-3 py-1.5 bg-slate-950/95 dark:bg-slate-950/95 sm:bg-transparent backdrop-blur-md">
              {/* Vertical Eval Bar */}
              <div className="h-[300px] sm:h-[420px]">
                <EvalBar
                  evaluation={currentEval}
                  orientation={boardOrientation}
                />
              </div>

              {/* Interactive Chessboard */}
              <div className="flex-1 max-w-[480px]">
                <ChessBoard
                  fen={currentFen}
                  orientation={boardOrientation}
                  lastMove={lastMoveHighlight}
                  bestMoveUci={currentEval?.bestMoveUci}
                  showBestMoveArrow={showBestMoveArrow}
                  onSwipeNext={() => {
                    setIsPlaying(false);
                    if (reviewResult && currentPly < reviewResult.totalPlies) {
                      setCurrentPly(currentPly + 1);
                    }
                  }}
                  onSwipePrev={() => {
                    setIsPlaying(false);
                    if (currentPly > 0) {
                      setCurrentPly(currentPly - 1);
                    }
                  }}
                />
              </div>
            </div>

            {/* Current Move Detail Banner */}
            {currentMove && (
              <div className={`w-full max-w-[480px] p-2.5 rounded-xl border flex items-center justify-between text-xs transition-colors ${
                isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
              }`}>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm">
                    {currentMove.moveNumber}.{currentMove.turn === 'w' ? '' : '..'}{currentMove.san}
                  </span>
                  <ClassificationBadge classification={currentMove.classification} size="sm" />
                </div>
                {currentMove.bestMoveSan && currentMove.classification !== 'best' && currentMove.classification !== 'brilliant' && (
                  <div className="text-[11px] text-slate-400">
                    Best: <span className="font-mono font-semibold text-emerald-400">{currentMove.bestMoveSan}</span>
                  </div>
                )}
              </div>
            )}

            {/* Navigation Controls */}
            {reviewResult && (
              <ReviewControls
                currentPly={currentPly}
                totalPlies={reviewResult.totalPlies}
                onSelectPly={(ply) => {
                  setIsPlaying(false);
                  setCurrentPly(ply);
                }}
                orientation={boardOrientation}
                onFlipOrientation={() =>
                  setBoardOrientation(boardOrientation === 'white' ? 'black' : 'white')
                }
                showBestMoveArrow={showBestMoveArrow}
                onToggleBestMoveArrow={() => setShowBestMoveArrow(!showBestMoveArrow)}
                isPlaying={isPlaying}
                onTogglePlay={() => setIsPlaying(!isPlaying)}
                onStopPlay={() => setIsPlaying(false)}
              />
            )}

            {/* Evaluation Graph */}
            {reviewResult && (
              <div className="w-full max-w-[480px]">
                <EvalGraph
                  evaluations={reviewResult.evaluations}
                  moves={reviewResult.moves}
                  currentPly={currentPly}
                  onSelectPly={(ply) => {
                    setIsPlaying(false);
                    setCurrentPly(ply);
                  }}
                />
              </div>
            )}
          </div>

          {/* Right Column: Move List, Accuracy Stats & Key Moments Tabs (Cols 8-12) */}
          <div className="lg:col-span-5 flex flex-col gap-3 w-full">
            {/* Tabs Selector */}
            <div className={`flex rounded-xl p-1 border gap-1 text-xs transition-colors ${
              isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <button
                onClick={() => setActiveTab('moves')}
                className={`flex-1 py-1.5 px-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'moves'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5" />
                <span>Move List</span>
              </button>
              <button
                onClick={() => setActiveTab('stats')}
                className={`flex-1 py-1.5 px-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'stats'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Accuracy & Stats</span>
              </button>
              <button
                onClick={() => setActiveTab('moments')}
                className={`flex-1 py-1.5 px-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'moments'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Key Moments</span>
              </button>
            </div>

            {/* Tab Contents */}
            {reviewResult && (
              <>
                {activeTab === 'moves' && (
                  <MoveList
                    moves={reviewResult.moves}
                    currentPly={currentPly}
                    onSelectPly={(ply) => {
                      setIsPlaying(false);
                      setCurrentPly(ply);
                    }}
                    onMoveClickStopAutoplay={() => setIsPlaying(false)}
                  />
                )}

                {activeTab === 'stats' && (
                  <div className="space-y-3">
                    <PlayerStatsCard review={reviewResult} />
                    <button
                      onClick={() => setIsExportModalOpen(true)}
                      className="w-full py-2.5 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 hover:text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                    >
                      <Share2 className="w-4 h-4 text-emerald-400" />
                      <span>Export & Share Game Summary</span>
                    </button>
                  </div>
                )}

                {activeTab === 'moments' && (
                  <KeyMoments
                    moves={reviewResult.moves}
                    currentPly={currentPly}
                    onSelectPly={(ply) => {
                      setIsPlaying(false);
                      setCurrentPly(ply);
                    }}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className={`mt-auto border-t py-4 px-4 text-center text-xs text-slate-500 transition-colors ${
        isDarkMode ? 'bg-slate-950 border-slate-850' : 'bg-slate-100 border-slate-200'
      }`}>
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Review Lens • Client-Side Post-Game Analysis • Stockfish GPLv3</span>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsAboutModalOpen(true)}
              className="hover:text-emerald-400 transition-colors cursor-pointer"
            >
              Stockfish GPLv3
            </button>
            <span>•</span>
            <button
              onClick={() => setIsPrivacyModalOpen(true)}
              className="hover:text-emerald-400 transition-colors cursor-pointer"
            >
              Privacy
            </button>
            <span>•</span>
            <span className="text-amber-500/80">Approximation, not chess.com</span>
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

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        review={reviewResult}
      />

      <FirstRunNoticeModal
        isOpen={isFirstRunNoticeOpen}
        onAccept={handleAcceptFirstRunNotice}
      />

      <PrivacyPolicyModal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
      />

      <AboutModal
        isOpen={isAboutModalOpen}
        onClose={() => setIsAboutModalOpen(false)}
      />

      {/* Offline Indicator */}
      <OfflineIndicator />
    </div>
  );
}
