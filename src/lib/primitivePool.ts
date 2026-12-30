import {
  computeFitnessPct,
  type PrimitiveWorkerRequest,
  type PrimitiveWorkerResponse,
  type ShapeMode,
  type StopMode,
} from '../types/primitive';
import type { PoolRunMetrics } from './metricsLogger';

const TOTAL_TRIALS_PER_STEP = 16;
const SWEET_SPOT_MAX_SHAPES = 3000;

export interface PrimitivePoolCallbacks {
  onReady: (workerCount: number) => void;
  onInitialized: (data: {
    width: number;
    height: number;
    bgColor: string;
    initialScore: number;
  }) => void;
  onStep: (data: {
    shapes: string[];
    score: number;
    totalShapes: number;
    targetShapes: number;
  }) => void;
  onPaused: () => void;
  onCompleted: (data: { totalShapes: number; score: number; metrics: PoolRunMetrics }) => void;
  onError: (message: string) => void;
}

export interface StartRunParams {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  bgHex: string;
  mode: ShapeMode;
  stopMode: StopMode;
  targetShapes: number;
  targetFitness: number;
  alpha: number;
  repeat: number;
}

interface Candidate {
  shape: string;
  alpha: number;
  energy: number;
}

function detectOptimalWorkerCount(): number {
  const cores =
    typeof navigator !== 'undefined' && navigator.hardwareConcurrency
      ? navigator.hardwareConcurrency
      : 4;
  const isSmallScreen =
    typeof window !== 'undefined' && window.innerWidth < 768;
  const maxWorkers = isSmallScreen ? 4 : 8;
  return Math.max(1, Math.min(maxWorkers, cores));
}

/**
 * Coordinates a pool of parallel Go/WASM Web Workers that split fogleman/primitive's
 * 16 hill-climb trials per shape across CPU cores without requiring SharedArrayBuffer.
 */
export class PrimitivePool {
  private readonly callbacks: PrimitivePoolCallbacks;
  private readonly workerCount: number;
  private workers: Worker[] = [];
  private loadPromise: Promise<void> | null = null;
  private isLoaded = false;
  private disposed = false;

  // Active generation run state
  private runId = 0;
  private mode: ShapeMode = 1;
  private stopMode: StopMode = 'fixed';
  private alpha = 128;
  private repeat = 0;
  private targetShapes = 0;
  private targetFitness = 68;
  private initialScore = 1;
  private activeStepId = 0;
  private totalShapes = 0;
  private lastScore = 1;
  private isRunning = false;
  private isPaused = false;
  private pauseRequested = false;

  // High-resolution run metrics
  private initStartedAt = 0;
  private initDurationMs = 0;
  private activeSegmentStart: number | null = null;
  private accumulatedActiveMs = 0;
  private stepStartedAt = 0;
  private stepDurationsMs: number[] = [];
  private initialEstimateMs: number | null = null;

  // Per-phase synchronization buffers
  private readyCount = 0;
  private initCount = 0;
  private initMetadata: {
    width: number;
    height: number;
    bgColor: string;
    initialScore: number;
  } | null = null;
  private stepCandidates: Candidate[] = [];
  private resolveLoad: (() => void) | null = null;
  private rejectLoad: ((err: Error) => void) | null = null;

  constructor(callbacks: PrimitivePoolCallbacks, workerCount?: number) {
    this.callbacks = callbacks;
    this.workerCount = workerCount ?? detectOptimalWorkerCount();
  }

  public getWorkerCount(): number {
    return this.workerCount;
  }

  public async load(): Promise<void> {
    if (this.isLoaded) return;
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = (async () => {
      const base = import.meta.env.BASE_URL || '/';
      const origin = window.location.origin;
      const wasmExecUrl = new URL(`${base}wasm/wasm_exec.js`, origin).href;
      const wasmBinaryUrl = new URL(`${base}wasm/primitive.wasm`, origin).href;

      // Fetch wasm_exec.js and compile primitive.wasm ONCE on the main thread,
      // then share the compiled WebAssembly.Module with all workers.
      const [execResp, wasmResp] = await Promise.all([
        fetch(wasmExecUrl),
        fetch(wasmBinaryUrl),
      ]);
      if (!execResp.ok) {
        throw new Error(`Failed to fetch wasm_exec.js (${execResp.status})`);
      }
      if (!wasmResp.ok) {
        throw new Error(`Failed to fetch primitive.wasm (${wasmResp.status})`);
      }

      const wasmExecCode = await execResp.text();
      let compiledModule: WebAssembly.Module | undefined;
      let wasmBytes: ArrayBuffer | undefined;

      if (typeof WebAssembly.compileStreaming === 'function') {
        try {
          compiledModule = await WebAssembly.compileStreaming(wasmResp.clone());
        } catch {
          wasmBytes = await wasmResp.arrayBuffer();
          compiledModule = await WebAssembly.compile(wasmBytes);
        }
      } else {
        wasmBytes = await wasmResp.arrayBuffer();
        compiledModule = await WebAssembly.compile(wasmBytes);
      }

      if (this.disposed) return;

      this.readyCount = 0;

      const allReady = new Promise<void>((resolve, reject) => {
        this.resolveLoad = resolve;
        this.rejectLoad = reject;
      });

      for (let i = 0; i < this.workerCount; i++) {
        const worker = new Worker(
          new URL('../workers/primitive.worker.ts', import.meta.url),
          { type: 'module' }
        );
        worker.onmessage = (event: MessageEvent<PrimitiveWorkerResponse>) => {
          this.handleWorkerMessage(i, event.data);
        };
        worker.onerror = () => {
          const err = new Error('Worker execution error');
          this.rejectLoad?.(err);
          this.callbacks.onError(
            'Something went wrong while creating your image. Please refresh the page and try again.'
          );
        };
        this.workers.push(worker);

        try {
          const req: PrimitiveWorkerRequest = {
            type: 'load',
            wasmExecCode,
            wasmModule: compiledModule,
          };
          worker.postMessage(req);
        } catch {
          // Fallback for engines where WebAssembly.Module cannot be structured-cloned.
          if (!wasmBytes) {
            wasmBytes = await (await fetch(wasmBinaryUrl)).arrayBuffer();
          }
          const bufCopy = wasmBytes.slice(0);
          worker.postMessage(
            {
              type: 'load',
              wasmExecCode,
              wasmBytes: bufCopy,
            } satisfies PrimitiveWorkerRequest,
            [bufCopy]
          );
        }
      }

      await allReady;
      this.isLoaded = true;
      this.callbacks.onReady(this.workerCount);
    })().catch((err) => {
      this.loadPromise = null;
      const msg = err instanceof Error ? err.message : String(err);
      this.callbacks.onError(msg);
      throw err;
    });

    return this.loadPromise;
  }

  public async start(params: StartRunParams): Promise<void> {
    await this.load();
    if (this.disposed) return;

    this.runId += 1;
    const currentRunId = this.runId;

    this.mode = params.mode;
    this.stopMode = params.stopMode;
    this.alpha = params.alpha;
    this.repeat = params.repeat;
    this.targetShapes =
      params.stopMode === 'sweet-spot' ? SWEET_SPOT_MAX_SHAPES : params.targetShapes;
    this.targetFitness = params.targetFitness;
    this.initialScore = 1;
    this.activeStepId = 0;
    this.totalShapes = 0;
    this.lastScore = 1;
    this.isRunning = true;
    this.isPaused = false;
    this.pauseRequested = false;
    this.initCount = 0;
    this.initMetadata = null;
    this.stepCandidates = [];

    // Reset metrics for this run
    this.initStartedAt = performance.now();
    this.initDurationMs = 0;
    this.activeSegmentStart = null;
    this.accumulatedActiveMs = 0;
    this.stepStartedAt = 0;
    this.stepDurationsMs = [];
    this.initialEstimateMs = null;

    const baseSeed = Date.now();
    for (let i = 0; i < this.workers.length; i++) {
      const bufCopy = params.rgba.slice().buffer;
      const req: PrimitiveWorkerRequest = {
        type: 'init',
        runId: currentRunId,
        rgba: bufCopy,
        width: params.width,
        height: params.height,
        bgHex: params.bgHex,
        seedOffset: baseSeed + (i + 1) * 9973,
      };
      this.workers[i].postMessage(req, [bufCopy]);
    }
  }

  public pause(): void {
    if (!this.isRunning || this.isPaused) return;
    this.pauseRequested = true;
  }

  public resume(): void {
    if (!this.isRunning || !this.isPaused) return;
    this.isPaused = false;
    this.pauseRequested = false;
    this.activeSegmentStart = performance.now();
    this.dispatchSearchOnly();
  }

  public addMore(extraShapes: number, mode: ShapeMode, alpha: number, repeat: number): void {
    if (!this.isLoaded || this.disposed) return;
    this.mode = mode;
    this.stopMode = 'fixed';
    this.alpha = alpha;
    this.repeat = repeat;
    this.targetShapes = this.totalShapes + extraShapes;
    this.isRunning = true;
    this.isPaused = false;
    this.pauseRequested = false;
    this.activeSegmentStart = performance.now();
    this.dispatchSearchOnly();
  }

  public dispose(): void {
    this.disposed = true;
    this.isRunning = false;
    for (const worker of this.workers) {
      worker.terminate();
    }
    this.workers = [];
  }

  private trialsForWorker(workerIndex: number): number {
    const count = this.workers.length;
    const base = Math.floor(TOTAL_TRIALS_PER_STEP / count);
    const rem = TOTAL_TRIALS_PER_STEP % count;
    return Math.max(1, workerIndex < rem ? base + 1 : base);
  }

  private getActiveGenMs(): number {
    if (this.activeSegmentStart !== null) {
      return this.accumulatedActiveMs + (performance.now() - this.activeSegmentStart);
    }
    return this.accumulatedActiveMs;
  }

  private pauseActiveTimer(): void {
    if (this.activeSegmentStart !== null) {
      this.accumulatedActiveMs += performance.now() - this.activeSegmentStart;
      this.activeSegmentStart = null;
    }
  }

  private recordStepFinished(): void {
    const now = performance.now();
    if (this.stepStartedAt > 0) {
      this.stepDurationsMs.push(now - this.stepStartedAt);
    }
    // Capture initial estimated total duration once warmup settles (~10% or >=5 shapes)
    if (
      this.initialEstimateMs === null &&
      this.stopMode === 'fixed' &&
      this.totalShapes > 0
    ) {
      const sampleThreshold = Math.min(this.targetShapes, Math.max(5, Math.ceil(this.targetShapes * 0.1)));
      if (this.totalShapes >= sampleThreshold) {
        const activeMs = this.getActiveGenMs();
        this.initialEstimateMs = (activeMs / this.totalShapes) * this.targetShapes;
      }
    }
  }

  private buildMetrics(): PoolRunMetrics {
    return {
      workerCount: this.workers.length,
      initDurationMs: this.initDurationMs,
      activeGenMs: this.getActiveGenMs(),
      stepCount: this.stepDurationsMs.length,
      totalShapes: this.totalShapes,
      targetShapes: this.targetShapes,
      stopMode: this.stopMode,
      targetFitness: this.targetFitness,
      initialScore: this.initialScore,
      finalScore: this.lastScore,
      initialEstimateMs: this.initialEstimateMs,
      stepDurationsMs: [...this.stepDurationsMs],
    };
  }

  private hasReachedGoal(totalShapes: number, score: number): boolean {
    if (totalShapes >= this.targetShapes) return true;
    if (this.stopMode === 'sweet-spot' && totalShapes > 0) {
      return computeFitnessPct(this.initialScore, score) >= this.targetFitness;
    }
    return false;
  }

  private dispatchSearchOnly(): void {
    if (this.hasReachedGoal(this.totalShapes, this.lastScore)) {
      this.pauseActiveTimer();
      this.isRunning = false;
      this.callbacks.onCompleted({
        totalShapes: this.totalShapes,
        score: this.lastScore,
        metrics: this.buildMetrics(),
      });
      return;
    }

    this.activeStepId += 1;
    this.stepCandidates = [];
    this.stepStartedAt = performance.now();

    for (let i = 0; i < this.workers.length; i++) {
      const req: PrimitiveWorkerRequest = {
        type: 'search',
        runId: this.runId,
        step: {
          stepId: this.activeStepId,
          mode: this.mode,
          alpha: this.alpha,
          searchCount: this.trialsForWorker(i),
        },
      };
      this.workers[i].postMessage(req);
    }
  }

  private handleWorkerMessage(workerIndex: number, msg: PrimitiveWorkerResponse): void {
    if (this.disposed) return;

    if (msg.type === 'ready') {
      this.readyCount += 1;
      if (this.readyCount === this.workers.length) {
        this.resolveLoad?.();
        this.resolveLoad = null;
        this.rejectLoad = null;
      }
      return;
    }

    if (msg.type === 'error') {
      if (msg.runId !== undefined && msg.runId !== this.runId) return;
      this.isRunning = false;
      this.rejectLoad?.(new Error(msg.message));
      this.callbacks.onError(msg.message);
      return;
    }

    // Ignore stale messages from previous runs
    if (msg.runId !== this.runId) return;

    if (msg.type === 'initialized') {
      this.initCount += 1;
      if (workerIndex === 0 || !this.initMetadata) {
        this.initMetadata = {
          width: msg.width,
          height: msg.height,
          bgColor: msg.bgColor,
          initialScore: msg.initialScore,
        };
      }
      if (this.initCount === this.workers.length && this.initMetadata) {
        this.initDurationMs = performance.now() - this.initStartedAt;
        this.activeSegmentStart = performance.now();
        this.initialScore = this.initMetadata.initialScore;
        this.lastScore = this.initMetadata.initialScore;
        this.callbacks.onInitialized(this.initMetadata);
        this.dispatchSearchOnly();
      }
      return;
    }

    if (msg.type === 'candidate') {
      if (msg.stepId !== this.activeStepId) return;

      this.stepCandidates.push({
        shape: msg.shape,
        alpha: msg.alpha,
        energy: msg.energy,
      });

      if (this.stepCandidates.length < this.workers.length) {
        return;
      }

      // Pick the single lowest-energy candidate across all parallel workers
      let winner = this.stepCandidates[0];
      for (let i = 1; i < this.stepCandidates.length; i++) {
        if (this.stepCandidates[i].energy < winner.energy) {
          winner = this.stepCandidates[i];
        }
      }
      this.stepCandidates = [];

      const remainingShapes = Math.max(1, this.targetShapes - this.totalShapes);
      const effectiveRepeat = Math.min(this.repeat, remainingShapes - 1);

      if (effectiveRepeat > 0) {
        // Leader worker applies winner + runs up to effectiveRepeat extra hill-climbs, then peers sync
        const req: PrimitiveWorkerRequest = {
          type: 'applyWithRepeat',
          runId: this.runId,
          shape: winner.shape,
          alpha: winner.alpha,
          repeat: effectiveRepeat,
        };
        this.workers[0].postMessage(req);
      } else {
        // Fast pipelined path (effectiveRepeat === 0): all workers apply winner immediately
        // and immediately begin searching for the next shape if continuing!
        const appliedJson = JSON.stringify([
          { shape: winner.shape, alpha: winner.alpha },
        ]);
        const nextStepWillRun =
          this.isRunning &&
          !this.pauseRequested &&
          !this.hasReachedGoal(this.totalShapes + 1, winner.energy);

        if (nextStepWillRun) {
          this.activeStepId += 1;
        }

        for (let i = 0; i < this.workers.length; i++) {
          const req: PrimitiveWorkerRequest = {
            type: 'applyBatch',
            runId: this.runId,
            appliedJson,
            emitSvg: i === 0,
            nextStep: nextStepWillRun
              ? {
                  stepId: this.activeStepId,
                  mode: this.mode,
                  alpha: this.alpha,
                  searchCount: this.trialsForWorker(i),
                }
              : undefined,
          };
          this.workers[i].postMessage(req);
        }
      }
      return;
    }

    if (msg.type === 'applied') {
      this.lastScore = msg.score;
      this.totalShapes = msg.totalShapes;
      this.recordStepFinished();
      this.stepStartedAt = performance.now();

      this.callbacks.onStep({
        shapes: msg.shapes,
        score: msg.score,
        totalShapes: msg.totalShapes,
        targetShapes: this.targetShapes,
      });

      if (this.hasReachedGoal(this.totalShapes, this.lastScore)) {
        this.pauseActiveTimer();
        this.isRunning = false;
        this.isPaused = false;
        this.pauseRequested = false;
        this.callbacks.onCompleted({
          totalShapes: this.totalShapes,
          score: this.lastScore,
          metrics: this.buildMetrics(),
        });
      } else if (this.pauseRequested) {
        this.pauseActiveTimer();
        this.isPaused = true;
        this.pauseRequested = false;
        this.callbacks.onPaused();
      }
      return;
    }

    if (msg.type === 'appliedWithRepeat') {
      this.lastScore = msg.score;
      this.totalShapes = msg.totalShapes;
      this.recordStepFinished();

      this.callbacks.onStep({
        shapes: msg.shapes,
        score: msg.score,
        totalShapes: msg.totalShapes,
        targetShapes: this.targetShapes,
      });

      const finished = this.hasReachedGoal(this.totalShapes, this.lastScore);
      const shouldPause = !finished && this.pauseRequested;
      const nextStepWillRun = this.isRunning && !finished && !shouldPause;

      if (nextStepWillRun) {
        this.activeStepId += 1;
        this.stepStartedAt = performance.now();
      }

      // Sync peer workers (1..K-1) with the leader's applied shapes + pipeline next search
      for (let i = 1; i < this.workers.length; i++) {
        const req: PrimitiveWorkerRequest = {
          type: 'applyBatch',
          runId: this.runId,
          appliedJson: msg.appliedJson,
          emitSvg: false,
          nextStep: nextStepWillRun
            ? {
                stepId: this.activeStepId,
                mode: this.mode,
                alpha: this.alpha,
                searchCount: this.trialsForWorker(i),
              }
            : undefined,
        };
        this.workers[i].postMessage(req);
      }

      // Leader (worker 0) already applied the shapes; start its next search if continuing
      if (nextStepWillRun) {
        const leaderReq: PrimitiveWorkerRequest = {
          type: 'search',
          runId: this.runId,
          step: {
            stepId: this.activeStepId,
            mode: this.mode,
            alpha: this.alpha,
            searchCount: this.trialsForWorker(0),
          },
        };
        this.workers[0].postMessage(leaderReq);
      } else if (finished) {
        this.pauseActiveTimer();
        this.isRunning = false;
        this.isPaused = false;
        this.pauseRequested = false;
        this.callbacks.onCompleted({
          totalShapes: this.totalShapes,
          score: this.lastScore,
          metrics: this.buildMetrics(),
        });
      } else if (shouldPause) {
        this.pauseActiveTimer();
        this.isPaused = true;
        this.pauseRequested = false;
        this.callbacks.onPaused();
      }
    }
  }
}
