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
  onSelectPly: (ply: number) => void;
  orientation: 'white' | 'black';
  onFlipOrientation: () => void;
  showBestMoveArrow: boolean;
  onToggleBestMoveArrow: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStopPlay: () => void;
}

export const ReviewControls: React.FC<ReviewControlsProps> = ({
  currentPly,
  totalPlies,
  onSelectPly,
  orientation,
  onFlipOrientation,
  showBestMoveArrow,
  onToggleBestMoveArrow,
  isPlaying,
  onTogglePlay,
  onStopPlay,
}) => {
  // Auto-play timer: advances move every 1200ms, stops at end of game
  useEffect(() => {
    if (!isPlaying) return;

    if (currentPly >= totalPlies) {
      onStopPlay();
      return;
    }

    const timer = setTimeout(() => {
      onSelectPly(currentPly + 1);
    }, 1200);

    return () => clearTimeout(timer);
  }, [isPlaying, currentPly, totalPlies, onSelectPly, onStopPlay]);

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['input', 'textarea'].includes((e.target as HTMLElement).tagName.toLowerCase())) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        onStopPlay();
        onSelectPly(Math.max(0, currentPly - 1));
      } else if (e.key === 'ArrowRight') {
        onStopPlay();
        onSelectPly(Math.min(totalPlies, currentPly + 1));
      } else if (e.key === 'Home') {
        onStopPlay();
        onSelectPly(0);
      } else if (e.key === 'End') {
        onStopPlay();
        onSelectPly(totalPlies);
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPly, totalPlies, onSelectPly, onStopPlay, onTogglePlay]);

  return (
    <div className="flex flex-col gap-2 w-full max-w-[480px]">
      {/* Primary Navigation Buttons */}
      <div className="flex items-center justify-between gap-1.5 bg-slate-900 border border-slate-800 p-2 rounded-xl shadow-lg">
        {/* Jump to start */}
        <button
          onClick={() => {
            onStopPlay();
            onSelectPly(0);
          }}
          disabled={currentPly === 0}
          className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
          title="Game Start (Home)"
          aria-label="First move"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>

        {/* Step previous */}
        <button
          onClick={() => {
            onStopPlay();
            onSelectPly(Math.max(0, currentPly - 1));
          }}
          disabled={currentPly === 0}
          className="flex-1 py-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center justify-center font-medium text-xs gap-1 cursor-pointer"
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
          onClick={() => {
            onStopPlay();
            onSelectPly(Math.min(totalPlies, currentPly + 1));
          }}
          disabled={currentPly >= totalPlies}
          className="flex-1 py-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center justify-center font-medium text-xs gap-1 cursor-pointer"
          title="Next move (Right arrow)"
          aria-label="Next move"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>

        {/* Jump to end */}
        <button
          onClick={() => {
            onStopPlay();
            onSelectPly(totalPlies);
          }}
          disabled={currentPly >= totalPlies}
          className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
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
          className="flex items-center gap-1.5 py-1 px-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 transition-colors"
          title="Flip board orientation"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Flip ({orientation === 'white' ? 'White' : 'Black'})</span>
        </button>

        {/* Best Move Arrow Toggle (off by default) */}
        <button
          onClick={onToggleBestMoveArrow}
          className={`flex items-center gap-1.5 py-1 px-2.5 rounded-lg border transition-colors ${
            showBestMoveArrow
              ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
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
