import {
  ENGINE_CONFIG,
  WIN_PROBABILITY_CONFIG,
} from '../analysis/classificationConfig';
import { centipawnsToWinProbability, mateToCentipawns } from '../analysis/math';
import { MultiPvInfo, PositionEvaluation } from '../analysis/types';

export type EngineStatus = 'loading' | 'ready' | 'error';

export class StockfishService {
  private worker: Worker | null = null;
  private status: EngineStatus = 'loading';
  private statusListeners: ((status: EngineStatus, error?: string) => void)[] = [];
  private lastError: string | null = null;
  private isInitializing: boolean = false;
  private initPromise: Promise<void> | null = null;
  private messageHandlers: ((line: string) => void)[] = [];
  private cancelRequested: boolean = false;
  private currentJobId: number = 0;
  private hasLoggedFirstPosition: boolean = false;

  constructor() {
    // Proactively initialize engine in background
    if (typeof window !== 'undefined') {
      this.init().catch((err) => {
        console.error('Initial Stockfish worker load failed:', err);
      });
    }
  }

  public getStatus(): EngineStatus {
    return this.status;
  }

  public getLastError(): string | null {
    return this.lastError;
  }

  public onStatusChange(callback: (status: EngineStatus, error?: string) => void): () => void {
    this.statusListeners.push(callback);
    callback(this.status, this.lastError || undefined);
    return () => {
      this.statusListeners = this.statusListeners.filter((cb) => cb !== callback);
    };
  }

  private setStatus(status: EngineStatus, error?: string): void {
    this.status = status;
    this.lastError = error || null;
    for (const listener of this.statusListeners) {
      listener(status, error);
    }
  }

  /**
   * Initializes the Stockfish Web Worker.
   * Tries primary WASM build (/stockfish.js), and falls back to pure JavaScript ASM build (/stockfish-19-asm.js).
   */
  public async init(): Promise<void> {
    if (this.status === 'ready' && this.worker) return;
    if (this.initPromise) return this.initPromise;

    this.setStatus('loading');
    this.isInitializing = true;

    this.initPromise = (async () => {
      let createdWorker: Worker | null = null;
      let lastInitError: string = '';

      // Strategy 1: Load primary Stockfish 19 Lite WASM (/stockfish.js#/stockfish.wasm)
      try {
        console.log('[Stockfish] Attempting to load primary WASM worker from /stockfish.js#/stockfish.wasm...');
        const w = new Worker('/stockfish.js#/stockfish.wasm');
        const isOk = await this.verifyWorkerHandshake(w, 5000);
        if (isOk) {
          createdWorker = w;
          console.log('[Stockfish] Primary WASM worker loaded and verified successfully.');
        } else {
          w.terminate();
          lastInitError = 'Primary WASM worker did not respond to UCI handshake';
        }
      } catch (err: unknown) {
        lastInitError = err instanceof Error ? err.message : String(err);
        console.warn('[Stockfish] Direct WASM worker initialization failed:', lastInitError);
      }

      // Strategy 2: Blob URL fallback using /stockfish.js
      if (!createdWorker) {
        try {
          console.log('[Stockfish] Attempting Blob URL instantiation of WASM worker...');
          const scriptRes = await fetch('/stockfish.js');
          if (scriptRes.ok) {
            const scriptText = await scriptRes.text();
            const blob = new Blob([scriptText], { type: 'application/javascript' });
            const blobUrl = URL.createObjectURL(blob);
            const wBlob = new Worker(`${blobUrl}#/stockfish.wasm`);
            const isOk = await this.verifyWorkerHandshake(wBlob, 6000);
            if (isOk) {
              createdWorker = wBlob;
              console.log('[Stockfish] Blob URL WASM worker loaded and verified successfully.');
            } else {
              wBlob.terminate();
            }
          }
        } catch (errBlob: unknown) {
          lastInitError = errBlob instanceof Error ? errBlob.message : String(errBlob);
          console.warn('[Stockfish] Blob URL WASM fallback failed:', lastInitError);
        }
      }

      // Strategy 3: Fallback to pure JS ASM build (/stockfish-19-asm.js)
      if (!createdWorker) {
        try {
          console.log('[Stockfish] Attempting fallback to pure JS ASM worker (/stockfish-19-asm.js)...');
          const wAsm = new Worker('/stockfish-19-asm.js');
          const isOk = await this.verifyWorkerHandshake(wAsm, 7000);
          if (isOk) {
            createdWorker = wAsm;
            console.log('[Stockfish] Fallback ASM worker loaded and verified successfully.');
          } else {
            wAsm.terminate();
            lastInitError = 'Fallback ASM worker did not respond to UCI handshake';
          }
        } catch (errAsm: unknown) {
          lastInitError = errAsm instanceof Error ? errAsm.message : String(errAsm);
          console.error('[Stockfish] Fallback ASM worker failed:', lastInitError);
        }
      }

      if (!createdWorker) {
        this.setStatus('error', lastInitError || 'All Stockfish worker loading strategies failed.');
        throw new Error(`Analysis failed: Could not initialize Stockfish engine (${lastInitError})`);
      }

      this.worker = createdWorker;

      this.worker.onmessage = (event: MessageEvent) => {
        const line = typeof event.data === 'string' ? event.data : String(event.data);
        for (const handler of [...this.messageHandlers]) {
          try {
            handler(line);
          } catch (hErr) {
            console.warn('[Stockfish] Handler error:', hErr);
          }
        }
      };

      this.worker.onerror = (err: ErrorEvent) => {
        console.error('[Stockfish] Worker runtime error:', err.message || err);
        this.setStatus('error', err.message || 'Worker runtime error');
      };

      // Configure engine options and wait for readyok
      this.worker.postMessage(`setoption name MultiPV value ${ENGINE_CONFIG.multiPv}`);
      await new Promise<void>((resolveReady) => {
        const readyTimer = setTimeout(() => {
          this.worker?.removeEventListener('message', onReady);
          resolveReady();
        }, 2000);
        const onReady = (e: MessageEvent) => {
          if (String(e.data || '').includes('readyok')) {
            clearTimeout(readyTimer);
            this.worker?.removeEventListener('message', onReady);
            resolveReady();
          }
        };
        this.worker!.addEventListener('message', onReady);
        this.worker!.postMessage('isready');
      });

      this.setStatus('ready');
      this.isInitializing = false;
    })();

    return this.initPromise;
  }

  /**
   * Helper to verify a candidate worker responds to UCI with 'uciok'
   */
  private verifyWorkerHandshake(w: Worker, timeoutMs = 5000): Promise<boolean> {
    return new Promise((resolve) => {
      let resolved = false;

      const timer = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          w.removeEventListener('message', onMsg);
          w.removeEventListener('error', onErr);
          resolve(false);
        }
      }, timeoutMs);

      const onMsg = (e: MessageEvent) => {
        const text = String(e.data || '');
        if (text.includes('uciok')) {
          if (!resolved) {
            resolved = true;
            clearTimeout(timer);
            w.removeEventListener('message', onMsg);
            w.removeEventListener('error', onErr);
            resolve(true);
          }
        }
      };

      const onErr = (err: ErrorEvent) => {
        console.warn('[Stockfish handshake error event]:', err.message || err);
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          w.removeEventListener('message', onMsg);
          w.removeEventListener('error', onErr);
          resolve(false);
        }
      };

      w.addEventListener('message', onMsg);
      w.addEventListener('error', onErr);
      w.postMessage('uci');
    });
  }

  /**
   * Evaluates a single position (FEN) at the given depth with MultiPV.
   * NEVER substitutes 0.0 on failure or timeout. Throws explicit error so "Analysis failed" is shown.
   * Logs raw UCI output for the first position as required by Issue 0.
   */
  public async evaluatePosition(
    fen: string,
    ply: number,
    depth: number = ENGINE_CONFIG.defaultDepth
  ): Promise<PositionEvaluation> {
    await this.init();
    if (!this.worker || this.status !== 'ready') {
      throw new Error('Analysis failed: Stockfish engine is not ready.');
    }

    const activeColor = fen.split(' ')[1] as 'w' | 'b';
    const isWhiteTurn = activeColor === 'w';

    const isFirstPosition = !this.hasLoggedFirstPosition;
    if (isFirstPosition) {
      console.log(`%c[Stockfish UCI Raw Output - Position 1 (Ply ${ply})] Starting search...`, 'color: #10b981; font-weight: bold;');
    }

    return new Promise<PositionEvaluation>((resolve, reject) => {
      const multiPvMap = new Map<number, MultiPvInfo>();
      let bestMoveUci: string | undefined;
      let hasFinished = false;

      // 8 second safety timeout per position
      const timeoutTimer = setTimeout(() => {
        if (!hasFinished) {
          hasFinished = true;
          cleanup();
          this.worker?.postMessage('stop');
          // STRICT FAIR PLAY: NEVER substitute 0.0! Throw explicit failure!
          reject(new Error(`Analysis failed: Stockfish engine timed out at position ${ply}.`));
        }
      }, 8000);

      const handler = (line: string) => {
        if (hasFinished) return;

        // Log raw UCI output for verification of the first position
        if (isFirstPosition) {
          console.log(`[Stockfish UCI Raw Output - Position 1]: ${line}`);
        }

        // Parse info lines: "info depth ... multipv 1 score cp 45 pv e2e4 c7c5 ..."
        if (line.startsWith('info') && line.includes('score')) {
          const depthMatch = line.match(/depth\s+(\d+)/);
          const multipvMatch = line.match(/multipv\s+(\d+)/);
          const cpMatch = line.match(/score\s+cp\s+(-?\d+)/);
          const mateMatch = line.match(/score\s+mate\s+(-?\d+)/);
          const pvMatch = line.match(/pv\s+(.+)$/);

          const currentDepth = depthMatch ? parseInt(depthMatch[1], 10) : depth;
          const multipv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;
          const pv = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];

          let rawCp: number | undefined;
          let rawMate: number | undefined;

          if (mateMatch) {
            rawMate = parseInt(mateMatch[1], 10);
            rawCp = mateToCentipawns(rawMate);
          } else if (cpMatch) {
            rawCp = parseInt(cpMatch[1], 10);
          }

          if (rawCp !== undefined) {
            const normalizedCpWhite = isWhiteTurn ? rawCp : -rawCp;
            const winProbWhite = centipawnsToWinProbability(normalizedCpWhite);

            multiPvMap.set(multipv, {
              multipv,
              depth: currentDepth,
              cp: rawCp,
              mate: rawMate,
              scoreNormalizedWhite: normalizedCpWhite,
              winProbabilityWhite: winProbWhite,
              pv,
              uci: pv[0],
            });
          }
        }

        // "bestmove e2e4 ponder e7e5"
        if (line.startsWith('bestmove')) {
          if (!hasFinished) {
            hasFinished = true;
            cleanup();

            if (isFirstPosition) {
              this.hasLoggedFirstPosition = true;
              console.log(`%c[Stockfish UCI Raw Output - Position 1] Completed! Bestmove: ${line}`, 'color: #10b981; font-weight: bold;');
            }

            const parts = line.split(/\s+/);
            bestMoveUci = parts[1] && parts[1] !== '(none)' ? parts[1] : undefined;

            const lines: MultiPvInfo[] = Array.from(multiPvMap.values()).sort(
              (a, b) => a.multipv - b.multipv
            );

            // If engine finished without returning any evaluation score:
            if (lines.length === 0) {
              // STRICT RULE: NEVER substitute 0.0!
              return reject(
                new Error(`Analysis failed: Stockfish engine returned no evaluation score for position at ply ${ply}.`)
              );
            }

            const primaryLine = lines[0];
            const winProbabilitySide = isWhiteTurn
              ? primaryLine.winProbabilityWhite
              : 100 - primaryLine.winProbabilityWhite;

            resolve({
              fen,
              ply,
              depth: primaryLine.depth,
              cp: primaryLine.cp,
              mate: primaryLine.mate,
              scoreNormalizedWhite: primaryLine.scoreNormalizedWhite,
              winProbabilityWhite: primaryLine.winProbabilityWhite,
              winProbabilitySide,
              bestMoveUci: bestMoveUci || primaryLine.uci,
              multiPvLines: lines,
            });
          }
        }
      };

      const cleanup = () => {
        clearTimeout(timeoutTimer);
        this.messageHandlers = this.messageHandlers.filter((h) => h !== handler);
      };

      this.messageHandlers.push(handler);

      // Issue commands to Stockfish
      this.worker!.postMessage(`position fen ${fen}`);
      this.worker!.postMessage(`go depth ${depth}`);
    });
  }

  public cancelAnalysis(): void {
    this.cancelRequested = true;
    this.currentJobId++;
    if (this.worker) {
      try {
        this.worker.postMessage('stop');
      } catch {
        // ignore
      }
    }
  }

  public isCancelRequested(): boolean {
    return this.cancelRequested;
  }

  public resetCancel(): number {
    this.cancelRequested = false;
    this.currentJobId++;
    return this.currentJobId;
  }

  public getCurrentJobId(): number {
    return this.currentJobId;
  }

  public destroy(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.setStatus('loading');
    this.initPromise = null;
    this.messageHandlers = [];
    this.hasLoggedFirstPosition = false;
  }
}

export const stockfish = new StockfishService();
