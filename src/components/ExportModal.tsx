import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode,
  FileText,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import { GameReviewResult } from '../analysis/types';

export interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  review: GameReviewResult | null;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  review,
}) => {
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const [copyError, setCopyError] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !review) return null;

  const { white, black, headers, moves, openingName, eco } = review;

  // Generate plain text / markdown share card
  const generateTextSummary = (): string => {
    return `🔍 Review Lens — Game Summary
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚔️ ${headers.White} (${headers.WhiteElo || '?'}) vs ${headers.Black} (${headers.BlackElo || '?'})
🏆 Result: ${headers.Result} • Opening: ${openingName} (${eco})
📅 ${headers.Date || 'Unknown date'} • ${headers.Event || 'Game'}

📊 ACCURACY & PERFORMANCE:
  ⬜ White: ${white.accuracy.toFixed(1)}% Accuracy (Est. ~${white.estimatedRating}) • ACPL: ${white.acpl}
  ⬛ Black: ${black.accuracy.toFixed(1)}% Accuracy (Est. ~${black.estimatedRating}) • ACPL: ${black.acpl}

🎯 MOVE CLASSIFICATIONS (White | Black):
  💎 Brilliant:    ${white.counts.brilliant || 0} | ${black.counts.brilliant || 0}
  ✨ Great (Only): ${white.counts.great || 0} | ${black.counts.great || 0}
  ⭐ Best Move:    ${white.counts.best || 0} | ${black.counts.best || 0}
  ✅ Excellent:    ${white.counts.excellent || 0} | ${black.counts.excellent || 0}
  👍 Good:         ${white.counts.good || 0} | ${black.counts.good || 0}
  📖 Book:         ${white.counts.book || 0} | ${black.counts.book || 0}
  ⚠️ Inaccuracy:   ${white.counts.inaccuracy || 0} | ${black.counts.inaccuracy || 0}
  ❓ Mistake:      ${white.counts.mistake || 0} | ${black.counts.mistake || 0}
  🎯 Missed Win:   ${white.counts.miss || 0} | ${black.counts.miss || 0}
  💥 Blunder:      ${white.counts.blunder || 0} | ${black.counts.blunder || 0}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Reviewed with Review Lens • Approximation, not chess.com`;
  };

  // Generate annotated PGN with evaluations and comments
  const generateAnnotatedPgn = (): string => {
    const escapeTag = (v: string) => v.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    let pgnHeaderLines = '';
    for (const [key, val] of Object.entries(headers)) {
      if (val && /^[A-Za-z0-9_]+$/.test(key)) {
        pgnHeaderLines += `[${key} "${escapeTag(String(val))}"]\n`;
      }
    }
    pgnHeaderLines += `[WhiteAccuracy "${white.accuracy.toFixed(1)}%"]\n`;
    pgnHeaderLines += `[BlackAccuracy "${black.accuracy.toFixed(1)}%"]\n`;
    pgnHeaderLines += `[WhiteEstimatedRating "${white.estimatedRating}"]\n`;
    pgnHeaderLines += `[BlackEstimatedRating "${black.estimatedRating}"]\n`;
    pgnHeaderLines += `[WhiteACPL "${white.acpl}"]\n`;
    pgnHeaderLines += `[BlackACPL "${black.acpl}"]\n\n`;

    let moveText = '';
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      if (m.turn === 'w') {
        moveText += `${m.moveNumber}. `;
      } else if (i === 0) {
        moveText += `${m.moveNumber}... `;
      }
      moveText += `${m.san} `;

      // NAG glyphs
      let nag = '';
      if (m.classification === 'brilliant') nag = '$3 '; // !!
      else if (m.classification === 'great') nag = '$1 '; // !
      else if (m.classification === 'inaccuracy') nag = '$6 '; // ?!
      else if (m.classification === 'mistake') nag = '$2 '; // ?
      else if (m.classification === 'blunder') nag = '$4 '; // ??
      else if (m.classification === 'miss') nag = '$2 '; // ?

      const ev = m.evalAfter;
      let evalTag: string;
      if (ev.mate !== undefined && ev.mate !== 0) {
        evalTag = `#${ev.scoreNormalizedWhite > 0 ? '' : '-'}${Math.abs(ev.mate)}`;
      } else if (ev.mate === 0) {
        evalTag = ''; // game over: no eval
      } else {
        evalTag = (ev.scoreNormalizedWhite / 100).toFixed(2);
      }
      const label = m.classification.charAt(0).toUpperCase() + m.classification.slice(1);
      const evalComment = `{ ${evalTag ? `[%eval ${evalTag}] ` : ''}${label} } `;
      moveText += nag + evalComment;
    }
    moveText += `${headers.Result || '*'}`;

    return pgnHeaderLines + moveText;
  };

  // Copy to clipboard helper
  const handleCopy = async (text: string, type: string) => {
    setCopyError(false);
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      // Fallback for browsers/contexts without the async Clipboard API (e.g. non-HTTPS).
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2500);
    } else {
      setCopyError(true);
    }
  };

  // File download helper
  const handleDownloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Revoke later: some browsers (Safari) start the download asynchronously.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Browser Print
  const handlePrint = () => {
    // Close the dialog first so the printout shows the review, not this modal.
    onClose();
    setTimeout(() => window.print(), 150);
  };

  const textSummary = generateTextSummary();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export game summary"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex flex-col w-full max-w-xl max-h-[90vh] rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-50">Export Game Summary</h2>
              <p className="text-xs text-slate-400">Share or download post-game review data</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1 text-slate-400 hover:text-slate-50 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Quick Copy Card */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span>Formatted Game Card</span>
              <button
                onClick={() => handleCopy(textSummary, 'summary')}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs transition-colors cursor-pointer shadow-xs"
              >
                {copiedType === 'summary' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-white" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy to Clipboard</span>
                  </>
                )}
              </button>
            </div>
            {copyError && (
              <p className="text-[11px] text-rose-500">
                Couldn't access the clipboard. Select the text below and copy it manually.
              </p>
            )}
            <pre className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed select-all">
              {textSummary}
            </pre>
          </div>

          {/* Export Formats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-800">
            {/* Download Annotated PGN */}
            <button
              onClick={() => {
                const pgnData = generateAnnotatedPgn();
                const whiteName = headers.White.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 40) || 'White';
                const blackName = headers.Black.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 40) || 'Black';
                handleDownloadFile(
                  pgnData,
                  `${whiteName}_vs_${blackName}_reviewed.pgn`,
                  'application/x-chess-pgn'
                );
              }}
              className="p-3 rounded-xl bg-slate-800/70 border border-slate-700 hover:border-emerald-500/80 hover:bg-slate-800 transition-all flex flex-col items-center text-center gap-1.5 cursor-pointer group"
            >
              <FileCode className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform" />
              <span className="font-semibold text-xs text-slate-50">Annotated PGN</span>
              <span className="text-[10px] text-slate-400">Includes [%eval] & NAGs</span>
            </button>

            {/* Download JSON Data */}
            <button
              onClick={() => {
                const jsonData = JSON.stringify(review, null, 2);
                handleDownloadFile(jsonData, `review_lens_data_${Date.now()}.json`, 'application/json');
              }}
              className="p-3 rounded-xl bg-slate-800/70 border border-slate-700 hover:border-emerald-500/80 hover:bg-slate-800 transition-all flex flex-col items-center text-center gap-1.5 cursor-pointer group"
            >
              <Download className="w-5 h-5 text-sky-400 group-hover:scale-110 transition-transform" />
              <span className="font-semibold text-xs text-slate-50">JSON Data</span>
              <span className="text-[10px] text-slate-400">Full raw review schema</span>
            </button>

            {/* Print / Save as PDF */}
            <button
              onClick={handlePrint}
              className="p-3 rounded-xl bg-slate-800/70 border border-slate-700 hover:border-emerald-500/80 hover:bg-slate-800 transition-all flex flex-col items-center text-center gap-1.5 cursor-pointer group"
            >
              <Printer className="w-5 h-5 text-purple-400 group-hover:scale-110 transition-transform" />
              <span className="font-semibold text-xs text-slate-50">Print / PDF</span>
              <span className="text-[10px] text-slate-400">Printable review summary</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/40 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
