import React from 'react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { ExternalLink, Info, Shield, X } from 'lucide-react';

export interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  useEscapeKey(isOpen, onClose);
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[85vh] rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl text-slate-100 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Info className="w-5 h-5 text-emerald-400" />
            <h2 className="font-bold text-base text-slate-50">About Review Lens & Open Source</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-50 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs text-slate-300 leading-relaxed pr-1">
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200">
            <strong>Disclaimer: Approximation, not chess.com</strong>
            <p className="mt-0.5 text-[11px] text-amber-300/90">
              Review Lens is an independent chess review web application. It does not use Chess.com branding, trademarks, or proprietary algorithms. It is built strictly for post-game education using open-source tools.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 text-sm mb-1">
              Stockfish Chess Engine (GNU GPLv3)
            </h3>
            <p className="mb-2">
              Review Lens is powered by Stockfish, the world's premier open-source chess engine. Stockfish is licensed under the <strong>GNU General Public License version 3 (GPLv3)</strong>.
            </p>
            <ul className="list-disc pl-4 space-y-1 text-slate-400">
              <li>
                Official Stockfish source code:{' '}
                <a
                  href="https://github.com/official-stockfish/Stockfish"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-400 hover:underline inline-flex items-center gap-0.5"
                >
                  <span>github.com/official-stockfish/Stockfish</span>
                  <ExternalLink className="w-3 h-3 inline" />
                </a>
              </li>
              <li>
                JavaScript & WebAssembly port: <strong>stockfish.js</strong> compiled by Niklas Fiekas and contributors.
              </li>
              <li>
                License: GNU General Public License v3.0 (GPLv3). You may obtain, modify, and redistribute the source code under the terms of GPLv3.
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 text-sm mb-1">
              Opening Book Attribution
            </h3>
            <p>
              Opening classifications and ECO codes are based on the <code className="text-emerald-400">lichess-org/chess-openings</code> dataset, dedicated to the public domain under Creative Commons Zero (CC0).
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 text-sm mb-1">
              Chess Pieces
            </h3>
            <p>
              "Cburnett" piece set by Colin M.L. Burnett, licensed under the GNU GPL v2 or later (as distributed with Lichess's open-source <code className="text-emerald-400">chessground</code>).
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 text-sm mb-1">
              Chess Pieces Artwork Attribution
            </h3>
            <p>
              The Staunton SVG piece vector set is designed by <strong>Colin M.L. Burnett</strong>, licensed under the <strong>Creative Commons Attribution-ShareAlike 3.0 Unported (CC BY-SA 3.0)</strong> license. Rendered as responsive inline vector SVGs with custom styling and drop shadows.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 text-sm mb-1">
              GNU GPLv3 Terms Summary
            </h3>
            <div className="p-3 rounded-xl bg-slate-950 font-mono text-[10px] text-slate-400 max-h-32 overflow-y-auto leading-normal">
              This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
              <br /><br />
              This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-2 w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  );
};
