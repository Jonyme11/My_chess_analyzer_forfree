import { ENGINE_CONFIG } from '../analysis/classificationConfig';
import { centipawnsToWinProbability, mateToCentipawns } from '../analysis/math';
import { MultiPvInfo, PositionEvaluation } from '../analysis/types';

export type EngineStatus = 'loading' | 'ready' | 'error';

/** Resolves a file in /public against the app's base path (e.g. "/" or "/My_chess_analyzer_forfree/"). */
function assetUrl(file: string): string {
  const base = import.meta.env?.BASE_URL || '/';
  return new URL(base + file, window.location.href).href;
}

/**
 * Parses one UCI "info" line. Returns null for lines that carry no usable score
 * (e.g. "info string ...", "info currmove ...", or bound-only scores).
 */
export function parseUciInfoLine(
  line: string
): { depth: number; multipv: number; cp?: number; mate?: number; pv: string[] } | null {
  if (!line.startsWith('info') || !/\sscore\s/.test(line)) return null;
  // Aspiration-window fail-high/low scores are not final; skip them.
  if (/\s(lowerbound|upperbound)(\s|$)/.test(line)) return null;

  const depthMatch = line.match(/\sdepth\s+(\d+)/);
  const multipvMatch = line.match(/\smultipv\s+(\d+)/);
  const cpMatch = line.match(/\sscore\s+cp\s+(-?\d+)/);
  const mateMatch = line.match(/\sscore\s+mate\s+(-?\d+)/);
  // NOTE: must require a leading space so that "multipv 1 ..." is not mistaken for "pv 1 ...".
  const pvMatch = line.match(/\spv\s+(.+)$/);

  if (!cpMatch && !mateMatch) return null;

  return {
    depth: depthMatch ? parseInt(depthMatch[1], 10) : 0,
    multipv: multipvMatch ? parseInt(multipvMatch[1], 10) : 1,
    cp: cpMatch ? parseInt(cpMatch[1], 10) : undefined,
    mate: mateMatch ? parseInt(mateMatch[1], 10) : undefined,
    pv: pvMatch ? pvMatch[1].trim().split(/\s+/) : [],
  };
}

export class StockfishService {
  private worker: Worker | null = null;
  private status: EngineStatus = 'loading';
  private statusListeners: ((status: EngineStatus, error?: string) => void)[] = [];
  private lastError: string | null = null;
  private initPromise: Promise<void> | null = null;
  private messageHandlers: ((line: string) => void)[] = [];
  private cancelRequested = false;
  private currentJobId = 0;
  /** Serializes searches so a stale "bestmove" can never be attributed to the next position. */
  private searchQueue: Promise<unknown> = Promise.resolve();
  /** Rejects the in-flight search (used when the worker crashes or is destroyed). */
  private abortActiveSearch: ((err: Error) => void) | null = null;

  constructor(autoInit = true) {
    // Proactively initialize engine in background
    if (autoInit && typeof window !== 'undefined' && typeof Worker !== 'undefined') {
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
   * Tries the primary WASM build (/stockfish.js), a Blob URL copy of it, and finally
   * the pure JavaScript ASM build (/stockfish-19-asm.js).
   * A failed init can be retried: the cached promise is cleared on failure.
   */
  public async init(): Promise<void> {
    if (this.status === 'ready' && this.worker) return;
    if (this.initPromise) return this.initPromise;

    this.setStatus('loading');

    this.initPromise = (async () => {
      let createdWorker: Worker | null = null;
      let lastInitError = '';

      const tryWorker = async (url: string, timeoutMs: number, label: string) => {
        let w: Worker | null = null;
        try {
          w = new Worker(url);
          if (await this.verifyWorkerHandshake(w, timeoutMs)) return w;
          lastInitError = `${label} did not respond to UCI handshake`;
        } catch (err: unknown) {
          lastInitError = err instanceof Error ? err.message : String(err);
          console.warn(`[Stockfish] ${label} failed:`, lastInitError);
        }
        w?.terminate();
        return null;
      };

      // Strategy 1: primary Stockfish 19 Lite WASM
      createdWorker = await tryWorker(
        `${assetUrl('stockfish.js')}#${assetUrl('stockfish.wasm')}`,
        8000,
        'Primary WASM worker'
      );

      // Strategy 2: Blob URL copy of the WASM loader (for CSP/sandbox setups that block direct workers)
      if (!createdWorker) {
        try {
          const scriptRes = await fetch(assetUrl('stockfish.js'));
          if (scriptRes.ok) {
            const blob = new Blob([await scriptRes.text()], { type: 'application/javascript' });
            const blobUrl = URL.createObjectURL(blob);
            // The blob has no base URL, so the wasm path must be absolute.
            const wasmUrl = assetUrl('stockfish.wasm');
            createdWorker = await tryWorker(`${blobUrl}#${wasmUrl}`, 8000, 'Blob URL WASM worker');
            if (!createdWorker) URL.revokeObjectURL(blobUrl);
          }
        } catch (errBlob: unknown) {
          lastInitError = errBlob instanceof Error ? errBlob.message : String(errBlob);
        }
      }

      // Strategy 3: pure JS ASM build (slow, but works without WebAssembly)
      if (!createdWorker) {
        createdWorker = await tryWorker(assetUrl('stockfish-19-asm.js'), 15000, 'Fallback ASM worker');
      }

      if (!createdWorker) {
        throw new Error(
          `Could not initialize Stockfish engine (${lastInitError || 'all loading strategies failed'})`
        );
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
        const message = err.message || 'Worker runtime error';
        console.error('[Stockfish] Worker runtime error:', message);
        this.handleWorkerFailure(message);
      };

      // Configure engine options and wait for readyok
      this.worker.postMessage(`setoption name Hash value ${ENGINE_CONFIG.hashMb}`);
      this.worker.postMessage(`setoption name MultiPV value ${ENGINE_CONFIG.multiPv}`);
      await this.waitForReady(5000);

      this.setStatus('ready');
    })();

    try {
      await this.initPromise;
    } catch (err) {
      // Allow a later retry instead of caching the rejected promise forever.
      this.initPromise = null;
      this.worker = null;
      this.setStatus('error', err instanceof Error ? err.message : String(err));
      throw err;
    }
  }

  private waitForReady(timeoutMs: number): Promise<void> {
    return new Promise<void>((resolve) => {
      const onLine = (line: string) => {
        if (line.includes('readyok')) finish();
      };
      const timer = setTimeout(() => finish(), timeoutMs);
      const finish = () => {
        clearTimeout(timer);
        this.messageHandlers = this.messageHandlers.filter((h) => h !== onLine);
        resolve();
      };
      this.messageHandlers.push(onLine);
      this.worker?.postMessage('isready');
    });
  }

  /** Tears down a crashed worker so the next request re-initializes from scratch. */
  private handleWorkerFailure(message: string): void {
    this.abortActiveSearch?.(new Error(`Analysis failed: Stockfish worker crashed (${message}).`));
    this.abortActiveSearch = null;
    try {
      this.worker?.terminate();
    } catch {
      // ignore
    }
    this.worker = null;
    this.initPromise = null;
    this.messageHandlers = [];
    this.setStatus('error', message);
  }

  /**
   * Helper to verify a candidate worker responds to UCI with 'uciok'
   */
  private verifyWorkerHandshake(w: Worker, timeoutMs = 5000): Promise<boolean> {
    return new Promise((resolve) => {
      let resolved = false;

      const done = (ok: boolean) => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timer);
        w.removeEventListener('message', onMsg);
        w.removeEventListener('error', onErr);
        resolve(ok);
      };

      const timer = setTimeout(() => done(false), timeoutMs);

      const onMsg = (e: MessageEvent) => {
        if (String(e.data || '').includes('uciok')) done(true);
      };

      const onErr = (err: ErrorEvent) => {
        console.warn('[Stockfish handshake error event]:', err.message || err);
        done(false);
      };

      w.addEventListener('message', onMsg);
      w.addEventListener('error', onErr);
      w.postMessage('uci');
    });
  }

  /**
   * Evaluates a single position (FEN) at the given depth with MultiPV.
   *
   * Searches are queued so only one runs at a time. If the search takes longer than
   * the soft time budget, the engine is told to "stop" and the deepest completed
   * result is used (a real engine score, never a placeholder). Only if the engine
   * stops responding entirely does this reject.
   */
  public evaluatePosition(
    fen: string,
    ply: number,
    depth: number = ENGINE_CONFIG.defaultDepth
  ): Promise<PositionEvaluation> {
    const run = () => this.runSearch(fen, ply, depth);
    const result = this.searchQueue.then(run, run);
    // Keep the queue alive regardless of this search's outcome.
    this.searchQueue = result.catch(() => undefined);
    return result;
  }

  private async runSearch(fen: string, ply: number, depth: number): Promise<PositionEvaluation> {
    await this.init();
    const worker = this.worker;
    if (!worker || this.status !== 'ready') {
      throw new Error('Analysis failed: Stockfish engine is not ready.');
    }

    const isWhiteTurn = fen.split(' ')[1] !== 'b';
    // Deeper searches get more time; slow devices hit the soft limit and fall back to "stop".
    const softTimeoutMs = Math.max(10000, 1500 * Math.pow(1.35, Math.max(0, depth - 10)) * 4);
    const hardTimeoutMs = softTimeoutMs + 10000;

    return new Promise<PositionEvaluation>((resolve, reject) => {
      const multiPvMap = new Map<number, MultiPvInfo>();
      let finished = false;

      const cleanup = () => {
        finished = true;
        clearTimeout(softTimer);
        clearTimeout(hardTimer);
        this.messageHandlers = this.messageHandlers.filter((h) => h !== handler);
        if (this.abortActiveSearch === abort) this.abortActiveSearch = null;
      };

      const abort = (err: Error) => {
        if (finished) return;
        cleanup();
        reject(err);
      };

      const softTimer = setTimeout(() => {
        if (!finished) worker.postMessage('stop');
      }, softTimeoutMs);

      const hardTimer = setTimeout(() => {
        if (finished) return;
        abort(new Error(`Analysis failed: Stockfish stopped responding at position ${ply}.`));
        // The engine is wedged; restart it so later analyses can work.
        this.handleWorkerFailure('engine stopped responding');
      }, hardTimeoutMs);

      const handler = (line: string) => {
        if (finished) return;

        const info = parseUciInfoLine(line);
        if (info) {
          const rawCp = info.mate !== undefined ? mateToCentipawns(info.mate) : info.cp!;
          const normalizedCpWhite = isWhiteTurn ? rawCp : -rawCp;
          multiPvMap.set(info.multipv, {
            multipv: info.multipv,
            depth: info.depth || depth,
            cp: info.mate !== undefined ? undefined : info.cp,
            mate: info.mate,
            scoreNormalizedWhite: normalizedCpWhite,
            winProbabilityWhite: centipawnsToWinProbability(normalizedCpWhite),
            pv: info.pv,
            uci: info.pv[0],
          });
          return;
        }

        if (line.startsWith('bestmove')) {
          cleanup();

          const parts = line.trim().split(/\s+/);
          const bestMoveUci = parts[1] && parts[1] !== '(none)' ? parts[1] : undefined;

          const lines = Array.from(multiPvMap.values()).sort((a, b) => a.multipv - b.multipv);
          if (lines.length === 0) {
            reject(
              new Error(`Analysis failed: Stockfish returned no evaluation for position at ply ${ply}.`)
            );
            return;
          }

          const primaryLine = lines[0];
          resolve({
            fen,
            ply,
            depth: primaryLine.depth,
            cp: primaryLine.cp,
            mate: primaryLine.mate,
            scoreNormalizedWhite: primaryLine.scoreNormalizedWhite,
            winProbabilityWhite: primaryLine.winProbabilityWhite,
            winProbabilitySide: isWhiteTurn
              ? primaryLine.winProbabilityWhite
              : 100 - primaryLine.winProbabilityWhite,
            bestMoveUci: bestMoveUci || primaryLine.uci,
            multiPvLines: lines,
          });
        }
      };

      this.abortActiveSearch = abort;
      this.messageHandlers.push(handler);
      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go depth ${depth}`);
    });
  }

  public cancelAnalysis(): void {
    this.cancelRequested = true;
    this.currentJobId++;
    try {
      // The in-flight search will still emit "bestmove" and resolve; the queue stays consistent.
      this.worker?.postMessage('stop');
    } catch {
      // ignore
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

  /** Fully restarts the engine (used by the "retry" button). */
  public async restart(): Promise<void> {
    this.destroy();
    await this.init();
  }

  public destroy(): void {
    this.abortActiveSearch?.(new Error('Analysis was cancelled.'));
    this.abortActiveSearch = null;
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.initPromise = null;
    this.messageHandlers = [];
    this.setStatus('loading');
  }
}

export const stockfish = new StockfishService();

/** Extra engines (each its own single-threaded worker) used to analyse positions in parallel. */
const helperEngines: StockfishService[] = [];

/** How many engines to run at once: one per spare CPU core, capped to keep memory modest. */
export function recommendedEngineCount(): number {
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2;
  return Math.max(1, Math.min(ENGINE_CONFIG.maxParallelEngines, cores - 1));
}

/** The main engine plus up to `size - 1` helpers, created on first use and reused afterwards. */
export function getEnginePool(size = recommendedEngineCount()): StockfishService[] {
  while (helperEngines.length < size - 1) helperEngines.push(new StockfishService(false));
  return [stockfish, ...helperEngines.slice(0, Math.max(0, size - 1))];
}

/** Cancels the running analysis on every engine. */
export function cancelAllAnalysis(): void {
  stockfish.cancelAnalysis();
  for (const helper of helperEngines) helper.cancelAnalysis();
}
