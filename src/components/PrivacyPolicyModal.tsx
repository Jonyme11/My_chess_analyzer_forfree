import React from 'react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { Lock, Shield, X } from 'lucide-react';

export interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
}) => {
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
            <Shield className="w-5 h-5 text-emerald-400" />
            <h2 className="font-bold text-base text-slate-50">Privacy Policy</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-50 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs text-slate-300 leading-relaxed pr-1">
          <div>
            <h3 className="font-semibold text-slate-100 text-sm mb-1 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>1. Zero Data Collection & Zero Telemetry</span>
            </h3>
            <p>
              Review Lens is engineered with a strict offline-first, local-first privacy model. We do not operate tracking servers, analytics services, or telemetry collectors. No personal identifiers, IP addresses, or browsing history are stored or transmitted.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 text-sm mb-1">
              2. On-Device Chess Engine Execution
            </h3>
            <p>
              Every single position evaluation and move calculation is executed locally inside your web browser using Stockfish WebAssembly in a Web Worker. Your PGNs, game history, and notes never leave your personal device.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 text-sm mb-1">
              3. Public Chess.com API Integration
            </h3>
            <p>
              When you search for public player game archives, network requests are made directly from your browser to the public Chess.com API (<code className="text-emerald-400 font-mono">api.chess.com</code>). No intermediate proxies or servers intercept your request. Games are cached only in your local session memory.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 text-sm mb-1">
              4. Local Storage
            </h3>
            <p>
              Review Lens uses standard browser local storage (<code className="text-emerald-400 font-mono">localStorage</code>) solely to remember your UI preferences, such as light/dark mode and your confirmation of the fair-play educational notice.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 text-sm mb-1">
              5. Progressive Web App (PWA) Offline Storage
            </h3>
            <p>
              The service worker caches static application assets (HTML, CSS, icons, and the Stockfish WebAssembly bundle) to enable complete offline operation without internet connectivity.
            </p>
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
