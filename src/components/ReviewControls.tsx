import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';

export interface ReviewControlsProps {
  currentPly: number;
  totalPlies: number;
  /** User-initiated navigation (stops autoplay). */
  onSelectPly: (ply: number) => void;
  /** Autoplay step (must NOT stop autoplay). */
  onAutoAdvance: (ply: number) => void;
  orientation: 'white' | 'black';
  onFlipOrientation: () => void;
  showBestMoveArrow: boolean;
  onToggleBestMoveArrow: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStopPlay: () => void;
  /** Disable global keyboard shortcuts (e.g. while a dialog is open). */
  keyboardEnabled?: boolean;
}

const AUTOPLAY_INTERVAL_MS = 1200;

export const ReviewControls: React.FC<ReviewControlsProps> = ({
  currentPly,
  totalPlies,
  onSelectPly,
  onAutoAdvance,
  orientation,
  onFlipOrientation,
  showBestMoveArrow,
  onToggleBestMoveArrow,
  isPlaying,
  onTogglePlay,
  onStopPlay,
  keyboardEnabled = true,
}) => {
  // Auto-play timer: advances one move per interval and stops at the end of the game
  useEffect(() => {
    if (!isPlaying) return;

    if (currentPly >= totalPlies) {
      onStopPlay();
      return;
    }

    const timer = setTimeout(() => {
      onAutoAdvance(currentPly + 1);
    }, AUTOPLAY_INTERVAL_MS);

    return () => clearTimeout(timer);
  }, [isPlaying, currentPly, totalPlies, onAutoAdvance, onStopPlay]);

  // Keyboard navigation shortcuts
  useEffect(() => {
    if (!keyboardEnabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() || '';
      if (['input', 'textarea', 'select'].includes(tag) || target?.isContentEditable) {
        return;
      }

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          onSelectPly(Math.max(0, currentPly - 1));
          break;
        case 'ArrowRight':
          e.preventDefault();
          onSelectPly(Math.min(totalPlies, currentPly + 1));
          break;
        case 'Home':
          e.preventDefault();
          onSelectPly(0);
          break;
        case 'End':
          e.preventDefault();
          onSelectPly(totalPlies);
          break;
        case ' ':
          // Let Space activate a focused button normally instead of toggling twice.
          if (tag === 'button' || tag === 'a') return;
          e.preventDefault();
          onTogglePlay();
          break;
        case 'f':
        case 'F':
          onFlipOrientation();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [keyboardEnabled, currentPly, totalPlies, onSelectPly, onTogglePlay, onFlipOrientation]);

  return (
    <div className="no-print flex flex-col gap-2 w-full max-w-[520px]">
      {/* Primary Navigation Buttons */}
      <div className="flex items-center justify-between gap-1.5 bg-slate-900 border border-slate-800 p-2 rounded-xl shadow-lg">
        {/* Jump to start */}
        <button
          onClick={() => onSelectPly(0)}
          disabled={currentPly === 0}
          className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
          title="Game Start (Home)"
          aria-label="First move"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>

        {/* Step previous */}
        <button
          onClick={() => onSelectPly(Math.max(0, currentPly - 1))}
          disabled={currentPly === 0}
          className="flex-1 py-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center justify-center font-medium text-xs gap-1 cursor-pointer"
          title="Previous move (Left arrow)"
          aria-label="Previous move"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Prev</span>
        </button>

        {/* Play / Pause toggle */}
        <button
          onClick={onTogglePlay}
          className={`px-3 py-2 rounded-lg transition-colors flex items-center justify-center font-medium text-xs gap-1.5 cursor-pointer ${
            isPlaying
              ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/30 shadow-md'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30 shadow-md'
          }`}
          title="Auto-play (Spacebar)"
          aria-label={isPlaying ? 'Pause auto-play' : 'Start auto-play'}
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{isPlaying ? 'Pause' : 'Play'}</span>
        </button>

        {/* Step next */}
        <button
          onClick={() => onSelectPly(Math.min(totalPlies, currentPly + 1))}
          disabled={currentPly >= totalPlies}
          className="flex-1 py-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center justify-center font-medium text-xs gap-1 cursor-pointer"
          title="Next move (Right arrow)"
          aria-label="Next move"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>

        {/* Jump to end */}
        <button
          onClick={() => onSelectPly(totalPlies)}
          disabled={currentPly >= totalPlies}
          className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
          title="Game End (End)"
          aria-label="Last move"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
      </div>

      {/* Auxiliary Settings / Toggles */}
      <div className="flex items-center justify-between text-xs px-1 text-slate-400">
        {/* Flip Board */}
        <button
          onClick={onFlipOrientation}
          className="flex items-center gap-1.5 py-1 px-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 transition-colors cursor-pointer"
          title="Flip board orientation (F)"
          aria-label="Flip board"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Flip ({orientation === 'white' ? 'White' : 'Black'})</span>
        </button>

        {/* Best Move Arrow Toggle (off by default) */}
        <button
          onClick={onToggleBestMoveArrow}
          aria-pressed={showBestMoveArrow}
          className={`flex items-center gap-1.5 py-1 px-2.5 rounded-lg border transition-colors cursor-pointer ${
            showBestMoveArrow
              ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-600 dark:text-cyan-300'
              : 'bg-slate-900 border-slate-800 hover:bg-slate-800 text-slate-400'
          }`}
          title="Toggle engine suggested move arrow"
        >
          {showBestMoveArrow ? (
            <Eye className="w-3.5 h-3.5 text-cyan-400" />
          ) : (
            <EyeOff className="w-3.5 h-3.5" />
          )}
          <span>Best Move Arrow</span>
        </button>
      </div>
    </div>
  );
};
