import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Cpu, Loader2, RotateCw } from 'lucide-react';
import { EngineStatus, stockfish } from '../engine/stockfishService';

export const EngineStatusBadge: React.FC = () => {
  const [status, setStatus] = useState<EngineStatus>(stockfish.getStatus());
  const [errorMsg, setErrorMsg] = useState<string | null>(stockfish.getLastError());
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    return stockfish.onStatusChange((newStatus, err) => {
      setStatus(newStatus);
      setErrorMsg(err || null);
      if (newStatus === 'ready') setIsRetrying(false);
    });
  }, []);

  const handleRetry = async () => {
    setIsRetrying(true);
    stockfish.destroy();
    try {
      await stockfish.init();
    } catch {
      // status listener will receive error
    } finally {
      setIsRetrying(false);
    }
  };

  if (status === 'loading' || isRetrying) {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/25 text-[11px] font-medium" title="Stockfish engine is initializing in Web Worker">
        <Loader2 className="w-3 h-3 animate-spin" />
        <span>Engine: Loading...</span>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[11px] font-medium group relative cursor-pointer" onClick={handleRetry} title="Click to retry initializing Stockfish">
        <AlertCircle className="w-3 h-3 text-rose-400" />
        <span>Engine: Error</span>
        <RotateCw className="w-3 h-3 ml-0.5 hover:rotate-180 transition-transform" />
        {errorMsg && (
          <div className="absolute top-full right-0 mt-1 hidden group-hover:block z-50 p-2 rounded-lg bg-slate-900 border border-slate-700 text-[10px] text-slate-300 w-48 shadow-xl">
            {errorMsg}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 text-[11px] font-medium" title="Stockfish 19 WASM is running locally in Web Worker">
      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
      <span>Stockfish 19 WASM: Ready</span>
    </div>
  );
};
