import React from 'react';
import { BarChart3, Cpu, ShieldCheck } from 'lucide-react';
import { AnalyzeRequest, GameImporter } from './GameImporter';

interface HomeScreenProps {
  onAnalyze: (request: AnalyzeRequest) => void;
  isAnalyzing: boolean;
}

const FEATURES = [
  { icon: Cpu, title: 'Stockfish in your browser', text: 'Full engine review on your device — no account, no limits.' },
  { icon: BarChart3, title: 'Accuracy & move labels', text: 'Best, Great, Mistake, Blunder… plus key moments and an eval graph.' },
  { icon: ShieldCheck, title: 'Private', text: 'Your games never leave your device except to fetch them from Chess.com.' },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({ onAnalyze, isAnalyzing }) => (
  <div className="w-full max-w-5xl mx-auto grid lg:grid-cols-[1fr_minmax(0,30rem)] gap-6 lg:gap-10 items-start py-2 sm:py-6">
    <section className="space-y-5 lg:pt-6">
      <div className="space-y-3">
        <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-50 leading-tight">
          Review your chess games <span className="text-emerald-500">for free</span>
        </h2>
        <p className="text-sm sm:text-base text-slate-400 max-w-md">
          Enter your Chess.com username, pick a game, and get a full Stockfish game review — move
          by move.
        </p>
      </div>
      <ul className="hidden sm:grid gap-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3 items-start">
            <span className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
              <Icon className="w-4.5 h-4.5" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-slate-100">{title}</span>
              <span className="block text-xs text-slate-400">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>

    <section className="rounded-2xl bg-slate-900 border border-slate-800 shadow-xl p-4 sm:p-5">
      <GameImporter onAnalyze={onAnalyze} isAnalyzing={isAnalyzing} />
    </section>
  </div>
);
