import React from 'react';
import { Award, CheckCircle, ShieldCheck } from 'lucide-react';

export interface FirstRunNoticeModalProps {
  isOpen: boolean;
  onAccept: () => void;
}

export const FirstRunNoticeModal: React.FC<FirstRunNoticeModalProps> = ({
  isOpen,
  onAccept,
}) => {
  if (!isOpen) return null;

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl text-slate-100 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-50">Welcome to Review Lens</h2>
            <p className="text-xs text-slate-400">Post-Game Chess Analysis & Learning</p>
          </div>
        </div>

        <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
          <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-start gap-2.5">
            <Award className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-100">Strictly for Post-Game Learning</strong>
              <p className="text-slate-400 mt-0.5">
                Review Lens evaluates finished games only. To respect fair-play standards across chess communities, live or ongoing games cannot be analyzed.
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-100">100% On-Device Privacy</strong>
              <p className="text-slate-400 mt-0.5">
                All evaluations run locally on your device via Stockfish WebAssembly. No telemetry, no tracker, and no PGNs are ever uploaded to any server.
              </p>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 italic">
            * Review Lens is an independent educational tool and is an approximation, not chess.com.
          </div>
        </div>

        <button
          onClick={onAccept}
          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <CheckCircle className="w-4 h-4" />
          <span>I Understand & Agree</span>
        </button>
      </div>
    </div>
  );
};
