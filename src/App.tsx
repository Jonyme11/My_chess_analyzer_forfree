import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Info,
  ListOrdered,
  Moon,
  Plus,
  Share2,
  Shield,
  Sparkles,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { CLASSIFICATION_META } from './analysis/classificationConfig';
import { AnalysisProgress, analyzeGame } from './analysis/gameAnalyzer';
import { formatEvaluation } from './analysis/math';
import { GameReviewResult } from './analysis/types';
import { AboutModal } from './components/AboutModal';
import { ChessBoard } from './components/ChessBoard';
import { ClassificationIcon } from './components/ClassificationBadge';
import { EvalBar } from './components/EvalBar';
import { EvalGraph } from './components/EvalGraph';
import { ExportModal } from './components/ExportModal';
import { GameReport } from './components/GameReport';
import { FirstRunNoticeModal } from './components/FirstRunNoticeModal';
import { AnalyzeRequest } from './components/GameImporter';
import { HomeScreen } from './components/HomeScreen';
import { ImportModal } from './components/ImportModal';
import { KeyMoments } from './components/KeyMoments';
import { MoveList } from './components/MoveList';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReviewControls } from './components/ReviewControls';
import { cancelAllAnalysis, EngineStatus, stockfish } from './engine/stockfishService';
import { readStorage, writeStorage } from './utils/storage';

const THEME_KEY = 'review_lens_theme';
const FIRST_RUN_KEY = 'review_lens_first_run_accepted';
const VERDICT: Record<string, string> = {
  brilliant: 'is brilliant',
  great: 'is a great move',
  best: 'is best',
  excellent: 'is excellent',
  good: 'is good',
  book: 'is a book move',
  inaccuracy: 'is an inaccuracy',
  mistake: 'is a mistake',
  miss: 'is a miss',
  blunder: 'is a blunder',
};
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function getInitialDarkMode(): boolean {
  const saved = readStorage(THEME_KEY);
  if (saved === 'dark') return true;
  if (saved === 'light') return false;
  return typeof window.matchMedia === 'function'
    ? !window.matchMedia('(prefers-color-scheme: light)').matches
    : true;
}

/** Name / rating / accuracy strip shown above and below the board, like on chess sites. */
const PlayerBar: React.FC<{ review: GameReviewResult; color: 'white' | 'black' }> = ({ review, color }) => {
  const isWhite = color === 'white';
  const name = isWhite ? review.headers.White : review.headers.Black;
  const elo = isWhite ? review.headers.WhiteElo : review.headers.BlackElo;
  const stats = isWhite ? review.white : review.black;
  const result = review.headers.Result;
  const score =
    result === '1/2-1/2' ? '½' : result === '1-0' ? (isWhite ? '1' : '0') : result === '0-1' ? (isWhite ? '0' : '1') : null;

  return (
    <div className="flex items-center gap-2 px-1 py-1 min-w-0">
      <span
        className={`w-7 h-7 rounded-md shrink-0 border ${
          isWhite ? 'bg-[#f5f5f4] border-stone-400' : 'bg-[#262421] border-stone-600'
        }`}
        aria-hidden
      />
      <span className="font-semibold text-sm text-slate-50 truncate">{name || (isWhite ? 'White' : 'Black')}</span>
      {elo && <span className="text-xs text-slate-400 shrink-0">({elo})</span>}
      <span className="ml-auto flex items-center gap-1.5 shrink-0">
        <span
          className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-slate-800 text-slate-100"
          title="Accuracy"
        >
          {stats.accuracy.toFixed(1)}%
        </span>
        {score && (
          <span
            className={`text-xs font-bold w-6 text-center rounded-md py-0.5 ${
              score === '1' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
            title="Result"
          >
            {score}
          </span>
        )}
      </span>
    </div>
  );
};

export default function App() {
  const [reviewResult, setReviewResult] = useState<GameReviewResult | null>(null);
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
  const [isPlaying, setIsPlaying] = useState(false);
  const [engineStatus, setEngineStatus] = useState<EngineStatus>(stockfish.getStatus());
  const [engineError, setEngineError] = useState<string | null>(stockfish.getLastError());
  const [activeTab, setActiveTab] = useState<'report' | 'moves' | 'moments'>('report');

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

  useEffect(() => {
    return stockfish.onStatusChange((status, error) => {
      setEngineStatus(status);
      setEngineError(error || null);
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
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

  const handleAnalyze = async ({ pgn, depth, allowUnfinished, orientation }: AnalyzeRequest) => {
    cancelAllAnalysis();
    const runId = ++analysisRunRef.current;

    setIsPlaying(false);
    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisProgress({ currentPly: 0, totalPlies: 0, percentage: 1, status: 'parsing', depth });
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
      setCurrentPly(0);
      setBoardOrientation(orientation ?? 'white');
      setShowBestMoveArrow(false);
      setActiveTab('report');
      window.scrollTo({ top: 0 });
    } catch (err: unknown) {
      if (analysisRunRef.current !== runId) return;
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('cancelled')) setAnalysisError(msg);
    } finally {
      if (analysisRunRef.current === runId) {
        setIsAnalyzing(false);
        setAnalysisProgress(null);
      }
    }
  };

  const handleCancelAnalysis = () => {
    analysisRunRef.current++;
    cancelAllAnalysis();
    setIsAnalyzing(false);
    setAnalysisProgress(null);
  };

  const handleRetryEngine = () => {
    stockfish.restart().catch(() => {
      // The status listener surfaces the error.
    });
  };

  const goHome = () => {
    setIsPlaying(false);
    setReviewResult(null);
    setAnalysisError(null);
  };

  const totalPlies = reviewResult?.totalPlies ?? 0;

  const selectPly = useCallback(
    (ply: number) => setCurrentPly(Math.max(0, Math.min(totalPlies, ply))),
    [totalPlies]
  );

  const userSelectPly = useCallback(
    (ply: number) => {
      setIsPlaying(false);
      setActiveTab((tab) => (tab === 'report' ? 'moves' : tab));
      selectPly(ply);
    },
    [selectPly]
  );

  const stopPlay = useCallback(() => setIsPlaying(false), []);
  const togglePlay = useCallback(() => {
    if (!isPlaying && currentPly >= totalPlies) setCurrentPly(0);
    if (!isPlaying) setActiveTab((tab) => (tab === 'report' ? 'moves' : tab));
    setIsPlaying(!isPlaying);
  }, [isPlaying, currentPly, totalPlies]);

  const currentMove =
    reviewResult && currentPly > 0 ? reviewResult.moves[currentPly - 1] ?? null : null;
  const currentFen = currentMove
    ? currentMove.fenAfter
    : reviewResult?.evaluations[0]?.fen || START_FEN;
  const currentEval = reviewResult?.evaluations[currentPly] ?? null;
  const lastMoveHighlight = currentMove ? { from: currentMove.from, to: currentMove.to } : null;

  const showBestMoveHint =
    !!currentMove?.bestMoveSan &&
    !!currentMove.bestMoveUci &&
    currentMove.bestMoveUci !== currentMove.uci &&
    currentMove.classification !== 'book';

  const currentMeta = currentMove ? CLASSIFICATION_META[currentMove.classification] : null;

  const iconButton =
    'p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer';

  const tabClass = (tab: typeof activeTab) =>
    `flex-1 py-2 px-2 rounded-lg font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
      activeTab === tab ? 'bg-slate-800 text-slate-50 shadow-xs' : 'text-slate-400 hover:text-slate-200'
    }`;

  const evalGraph = reviewResult ? (
    <EvalGraph
      evaluations={reviewResult.evaluations}
      moves={reviewResult.moves}
      currentPly={currentPly}
      onSelectPly={userSelectPly}
    />
  ) : null;

  const topColor = boardOrientation === 'white' ? 'black' : 'white';
  const bottomColor = boardOrientation;
  const dateText = reviewResult?.headers.Date?.replace(/\.\?\?/g, '').replace(/\?/g, '');

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-40 border-b backdrop-blur-md px-3 sm:px-6 h-14 flex items-center bg-slate-950/90 border-slate-800">
        <div className="max-w-7xl w-full mx-auto flex items-center justify-between gap-2">
          <button
            onClick={goHome}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer"
            title="Home"
            aria-label="Review Lens home"
          >
            <span className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0 text-white font-black text-lg leading-none">
              ♞
            </span>
            <span className="font-black text-base tracking-tight">Review Lens</span>
          </button>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {engineStatus === 'error' ? (
              <button
                onClick={handleRetryEngine}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-500 text-xs font-semibold hover:bg-rose-500/25 cursor-pointer"
                title={engineError || 'Stockfish failed to start. Tap to retry.'}
              >
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Engine error · retry</span>
              </button>
            ) : (
              <span
                className="hidden sm:flex items-center gap-1.5 px-2 text-xs text-slate-400 select-none"
                title={engineStatus === 'ready' ? 'Stockfish is ready' : 'Stockfish is loading'}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    engineStatus === 'ready' ? 'bg-emerald-500' : 'bg-amber-400 animate-pulse'
                  }`}
                />
                Stockfish {engineStatus === 'ready' ? 'ready' : 'loading'}
              </span>
            )}

            <PWAInstallButton />

            {reviewResult && (
              <>
                <button
                  onClick={() => setIsExportModalOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                  title="Export summary, PGN or JSON"
                >
                  <Share2 className="w-4 h-4" />
                  <span className="hidden sm:inline">Export</span>
                </button>
                <button
                  onClick={() => setIsImportModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    New<span className="hidden sm:inline"> game</span>
                  </span>
                </button>
              </>
            )}

            <button
              onClick={toggleTheme}
              className={iconButton}
              title={isDarkMode ? 'Light mode' : 'Dark mode'}
              aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setIsAboutModalOpen(true)}
              className={iconButton}
              title="About"
              aria-label="About"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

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
                {engineStatus === 'loading' ? 'Starting Stockfish…' : 'Reviewing your game'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Depth {analysisProgress.depth} · {analysisProgress.currentMoveSan || 'Reading moves…'}
              </p>
            </div>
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
                <span>{analysisProgress.percentage}%</span>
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
              Cancel
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5 flex flex-col gap-4">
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

        {!reviewResult ? (
          <HomeScreen onAnalyze={handleAnalyze} isAnalyzing={isAnalyzing} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] gap-5 items-start">
            {/* Board column */}
            <div className="flex flex-col items-center gap-2 w-full min-w-0">
              <div className="sticky top-14 lg:static z-30 w-full max-w-[560px] flex flex-col py-1 bg-slate-950/95 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none">
                <div className="pl-[26px] sm:pl-8">
                  <PlayerBar review={reviewResult} color={topColor} />
                </div>
                <div className="flex items-stretch gap-1.5 sm:gap-2">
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
                <div className="pl-[26px] sm:pl-8">
                  <PlayerBar review={reviewResult} color={bottomColor} />
                </div>
              </div>

              <ReviewControls
                currentPly={currentPly}
                totalPlies={reviewResult.totalPlies}
                onSelectPly={userSelectPly}
                onAutoAdvance={selectPly}
                orientation={boardOrientation}
                onFlipOrientation={() => setBoardOrientation((o) => (o === 'white' ? 'black' : 'white'))}
                showBestMoveArrow={showBestMoveArrow}
                onToggleBestMoveArrow={() => setShowBestMoveArrow((v) => !v)}
                isPlaying={isPlaying}
                onTogglePlay={togglePlay}
                onStopPlay={stopPlay}
                keyboardEnabled={!isAnyModalOpen}
              />
            </div>

            {/* Review panel: the report comes first (and above the board on phones) */}
            <div className={`flex flex-col gap-3 w-full min-w-0 ${activeTab === 'report' ? 'order-first lg:order-none' : ''}`}>
              <div
                role="tablist"
                className="no-print flex rounded-xl p-1 border gap-1 text-xs bg-slate-900 border-slate-800"
              >
                <button role="tab" aria-selected={activeTab === 'report'} onClick={() => setActiveTab('report')} className={tabClass('report')}>
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Report</span>
                </button>
                <button role="tab" aria-selected={activeTab === 'moves'} onClick={() => setActiveTab('moves')} className={tabClass('moves')}>
                  <ListOrdered className="w-3.5 h-3.5" />
                  <span>Moves</span>
                </button>
                <button role="tab" aria-selected={activeTab === 'moments'} onClick={() => setActiveTab('moments')} className={tabClass('moments')}>
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Key moments</span>
                </button>
              </div>

              {activeTab === 'report' ? (
                <GameReport
                  review={reviewResult}
                  onStartReview={() => {
                    setActiveTab('moves');
                    userSelectPly(1);
                  }}
                  graph={evalGraph}
                />
              ) : (
                <>
                  {/* Current move explanation */}
                  <div
                    className="rounded-2xl bg-slate-900 border border-slate-800 p-4 min-h-[88px]"
                    aria-live="polite"
                  >
                    {currentMove && currentMeta ? (
                      <div className="flex gap-3">
                        <ClassificationIcon classification={currentMove.classification} className="w-9 h-9" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-sm font-bold text-slate-50">
                              <span className="font-mono">{currentMove.san}</span>{' '}
                              <span style={{ color: currentMeta.color }}>{VERDICT[currentMove.classification] ?? `is ${currentMeta.label.toLowerCase()}`}</span>
                            </p>
                            {currentEval && (
                              <span className="font-mono text-xs font-bold text-slate-300 shrink-0">
                                {formatEvaluation(currentEval)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400">{currentMove.classificationReason}</p>
                          {showBestMoveHint && (
                            <p className="text-xs text-slate-300">
                              Best was{' '}
                              <button
                                onClick={() => setShowBestMoveArrow(true)}
                                className="font-mono font-semibold text-emerald-500 hover:underline cursor-pointer"
                                title="Show the best move on the board"
                              >
                                {currentMove.bestMoveSan}
                              </button>
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 space-y-1">
                        <p className="text-sm font-bold text-slate-50">Ready to review</p>
                        <p>
                          Press ▶ or the → key to step through the game. White{' '}
                          <span className="font-mono font-semibold text-slate-200">
                            {reviewResult.white.accuracy.toFixed(1)}%
                          </span>{' '}
                          · Black{' '}
                          <span className="font-mono font-semibold text-slate-200">
                            {reviewResult.black.accuracy.toFixed(1)}%
                          </span>{' '}
                          accuracy.
                        </p>
                      </div>
                    )}
                  </div>

                  {evalGraph}
                  {activeTab === 'moves' && (
                    <MoveList
                      moves={reviewResult.moves}
                      currentPly={currentPly}
                      onSelectPly={userSelectPly}
                      startEvaluation={reviewResult.evaluations[0]}
                    />
                  )}
                  {activeTab === 'moments' && (
                    <KeyMoments moves={reviewResult.moves} currentPly={currentPly} onSelectPly={userSelectPly} />
                  )}
                  {/* Game info */}
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-bold text-sm text-slate-50 truncate" title={reviewResult.openingName}>
                        {reviewResult.openingName}
                      </h2>
                      {reviewResult.eco && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0">
                          {reviewResult.eco}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate">
                      {[reviewResult.headers.Result, reviewResult.headers.Event, dateText]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>

                </>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="mt-auto border-t py-4 px-4 text-xs text-slate-500 border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Review Lens · free on-device game review · an approximation, not affiliated with Chess.com</span>
          <div className="flex items-center gap-3">
            <button onClick={() => setIsPrivacyModalOpen(true)} className="flex items-center gap-1 hover:text-emerald-500 cursor-pointer">
              <Shield className="w-3.5 h-3.5" /> Privacy
            </button>
            <button onClick={() => setIsAboutModalOpen(true)} className="hover:text-emerald-500 cursor-pointer">
              Stockfish GPLv3
            </button>
          </div>
        </div>
      </footer>

      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onAnalyze={handleAnalyze}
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
