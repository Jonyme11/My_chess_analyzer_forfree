import React from 'react';
import { X } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { AnalyzeRequest, GameImporter } from './GameImporter';

export interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAnalyze: (request: AnalyzeRequest) => void;
  isAnalyzing: boolean;
}

export const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose, onAnalyze, isAnalyzing }) => {
  useEscapeKey(isOpen, onClose);
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Review a new game"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 sm:p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl text-slate-100">
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <h2 className="text-base font-bold text-slate-50">Review a new game</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-50 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-5">
          <GameImporter onAnalyze={onAnalyze} isAnalyzing={isAnalyzing} />
        </div>
      </div>
    </div>
  );
};
