import type {
  PrimitiveWorkerRequest,
  PrimitiveWorkerResponse,
  ShapeMode,
} from '../types/primitive';

interface GoWasmGlobal {
  Go?: new () => {
    importObject: WebAssembly.Imports;
    run(instance: WebAssembly.Instance): Promise<void>;
  };
  __onPrimitiveWasmReady?: () => void;
  primitiveInit?: (
    rgba: Uint8Array,
    width: number,
    height: number,
    bgHex: string
  ) =>
    | { error: string }
    | { width: number; height: number; bgColor: string; initialScore: number };
  primitiveStep?: (
    mode: number,
    alpha: number,
    repeat: number
  ) =>
    | { error: string }
    | { shapes: string[]; score: number; totalShapes: number };
  primitiveReset?: () => { ok: boolean };
}

const g = globalThis as unknown as GoWasmGlobal;

let wasmReady = false;
let wasmLoadingPromise: Promise<void> | null = null;

// Active run state
let isRunning = false;
let isPaused = false;
let currentMode: ShapeMode = 1;
let currentAlpha = 128;
let currentRepeat = 0;
let completedSteps = 0;
let targetSteps = 0;
let lastScore = 1;
let totalShapes = 0;
let stepTimer: ReturnType<typeof setTimeout> | null = null;

function post(msg: PrimitiveWorkerResponse): void {
  self.postMessage(msg);
}

function clearStepTimer(): void {
  if (stepTimer !== null) {
    clearTimeout(stepTimer);
    stepTimer = null;
  }
}

async function ensureWasmLoaded(): Promise<void> {
  if (wasmReady) return;
  if (wasmLoadingPromise) return wasmLoadingPromise;

  wasmLoadingPromise = (async () => {
    const base = import.meta.env.BASE_URL || '/';
    const origin = self.location.origin;
    const wasmExecUrl = new URL(`${base}wasm/wasm_exec.js`, origin).href;
    const wasmBinaryUrl = new URL(`${base}wasm/primitive.wasm`, origin).href;

    // Load Go's wasm_exec.js into worker global scope (module workers don't support importScripts).
    if (!g.Go) {
      const execResp = await fetch(wasmExecUrl);
      if (!execResp.ok) {
        throw new Error(`Failed to fetch wasm_exec.js (${execResp.status})`);
      }
      const execCode = await execResp.text();
      new Function(execCode)();
    }

    if (!g.Go) {
      throw new Error('Go WebAssembly runtime failed to initialize.');
    }

    const go = new g.Go();

    const readyPromise = new Promise<void>((resolve) => {
      g.__onPrimitiveWasmReady = () => resolve();
    });

    let instance: WebAssembly.Instance;
    if (typeof WebAssembly.instantiateStreaming === 'function') {
      try {
        const resp = await fetch(wasmBinaryUrl);
        if (!resp.ok) {
          throw new Error(`Failed to fetch primitive.wasm (${resp.status})`);
        }
        const instantiated = await WebAssembly.instantiateStreaming(
          resp,
          go.importObject
        );
        instance = instantiated.instance;
      } catch {
        // Fallback when server doesn't serve application/wasm MIME type.
        const resp = await fetch(wasmBinaryUrl);
        if (!resp.ok) {
          throw new Error(`Failed to fetch primitive.wasm (${resp.status})`);
        }
        const bytes = await resp.arrayBuffer();
        const instantiated = await WebAssembly.instantiate(bytes, go.importObject);
        instance = instantiated.instance;
      }
    } else {
      const resp = await fetch(wasmBinaryUrl);
      if (!resp.ok) {
        throw new Error(`Failed to fetch primitive.wasm (${resp.status})`);
      }
      const bytes = await resp.arrayBuffer();
      const instantiated = await WebAssembly.instantiate(bytes, go.importObject);
      instance = instantiated.instance;
    }

    // Start Go main() without awaiting (it blocks in select{} forever).
    void go.run(instance);
    await readyPromise;

    wasmReady = true;
    post({ type: 'ready' });
  })().catch((err) => {
    wasmLoadingPromise = null;
    throw err;
  });

  return wasmLoadingPromise;
}

function scheduleNextStep(): void {
  clearStepTimer();
  if (!isRunning || isPaused) return;

  if (completedSteps >= targetSteps) {
    isRunning = false;
    post({ type: 'completed', totalShapes, score: lastScore });
    return;
  }

  // Yield to the worker message queue between steps so pause/stop messages process immediately.
  stepTimer = setTimeout(() => {
    stepTimer = null;
    if (!isRunning || isPaused) return;

    if (!g.primitiveStep) {
      isRunning = false;
      post({ type: 'error', message: 'WASM primitiveStep is unavailable.' });
      return;
    }

    const res = g.primitiveStep(currentMode, currentAlpha, currentRepeat);
    if ('error' in res) {
      isRunning = false;
      post({ type: 'error', message: res.error });
      return;
    }

    completedSteps += 1;
    lastScore = res.score;
    totalShapes = res.totalShapes;

    post({
      type: 'step',
      shapes: res.shapes,
      score: res.score,
      stepIndex: completedSteps,
      targetSteps,
      totalShapes,
    });

    scheduleNextStep();
  }, 0);
}

self.onmessage = async (event: MessageEvent<PrimitiveWorkerRequest>) => {
  const msg = event.data;

  try {
    if (msg.type === 'load') {
      await ensureWasmLoaded();
      return;
    }

    if (msg.type === 'start') {
      await ensureWasmLoaded();
      clearStepTimer();
      isRunning = false;
      isPaused = false;

      if (!g.primitiveInit) {
        post({ type: 'error', message: 'WASM primitiveInit is unavailable.' });
        return;
      }

      const rgba = new Uint8Array(msg.rgba);
      const initRes = g.primitiveInit(rgba, msg.width, msg.height, msg.bgHex);
      if ('error' in initRes) {
        post({ type: 'error', message: initRes.error });
        return;
      }

      currentMode = msg.mode;
      currentAlpha = msg.alpha;
      currentRepeat = msg.repeat;
      completedSteps = 0;
      targetSteps = msg.targetSteps;
      lastScore = initRes.initialScore;
      totalShapes = 0;
      isRunning = true;
      isPaused = false;

      post({
        type: 'initialized',
        width: initRes.width,
        height: initRes.height,
        bgColor: initRes.bgColor,
        initialScore: initRes.initialScore,
      });

      scheduleNextStep();
      return;
    }

    if (msg.type === 'pause') {
      if (isRunning && !isPaused) {
        isPaused = true;
        clearStepTimer();
        post({ type: 'paused', stepIndex: completedSteps, targetSteps });
      }
      return;
    }

    if (msg.type === 'resume') {
      if (isRunning && isPaused) {
        isPaused = false;
        scheduleNextStep();
      }
      return;
    }

    if (msg.type === 'addMore') {
      await ensureWasmLoaded();
      currentMode = msg.mode;
      currentAlpha = msg.alpha;
      currentRepeat = msg.repeat;
      targetSteps = completedSteps + msg.extraSteps;
      isRunning = true;
      isPaused = false;
      scheduleNextStep();
      return;
    }

    if (msg.type === 'stop') {
      clearStepTimer();
      isRunning = false;
      isPaused = false;
      g.primitiveReset?.();
      post({ type: 'stopped' });
    }
  } catch (err) {
    isRunning = false;
    isPaused = false;
    clearStepTimer();
    const message = err instanceof Error ? err.message : String(err);
    post({ type: 'error', message });
  }
};
