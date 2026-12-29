import type {
  PrimitiveWorkerRequest,
  PrimitiveWorkerResponse,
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
    bgHex: string,
    seedOffset: number
  ) =>
    | { error: string }
    | { width: number; height: number; bgColor: string; initialScore: number };
  primitiveSearch?: (
    mode: number,
    alpha: number,
    searchCount: number
  ) => { error: string } | { shape: string; alpha: number; energy: number };
  primitiveApply?: (
    shapeJSON: string,
    alpha: number,
    repeat: number
  ) =>
    | { error: string }
    | { shapes: string[]; appliedJson: string; score: number; totalShapes: number };
  primitiveApplyBatch?: (
    appliedJson: string
  ) => { error: string } | { shapes: string[]; score: number; totalShapes: number };
  primitiveReset?: () => { ok: boolean };
}

const g = globalThis as unknown as GoWasmGlobal;
let wasmReady = false;

function post(msg: PrimitiveWorkerResponse): void {
  self.postMessage(msg);
}

async function initWasm(
  wasmExecCode: string,
  wasmModule?: WebAssembly.Module,
  wasmBytes?: ArrayBuffer
): Promise<void> {
  if (wasmReady) {
    post({ type: 'ready' });
    return;
  }

  if (!g.Go) {
    new Function(wasmExecCode)();
  }
  if (!g.Go) {
    throw new Error('Go WebAssembly runtime failed to initialize.');
  }

  const go = new g.Go();
  const readyPromise = new Promise<void>((resolve) => {
    g.__onPrimitiveWasmReady = () => resolve();
  });

  let instance: WebAssembly.Instance;
  if (wasmModule) {
    instance = await WebAssembly.instantiate(wasmModule, go.importObject);
  } else if (wasmBytes) {
    const result = await WebAssembly.instantiate(wasmBytes, go.importObject);
    instance = result.instance;
  } else {
    throw new Error('Missing WebAssembly module or binary bytes.');
  }

  void go.run(instance);
  await readyPromise;

  wasmReady = true;
  post({ type: 'ready' });
}

self.onmessage = async (event: MessageEvent<PrimitiveWorkerRequest>) => {
  const msg = event.data;

  try {
    if (msg.type === 'load') {
      await initWasm(msg.wasmExecCode, msg.wasmModule, msg.wasmBytes);
      return;
    }

    if (!wasmReady) {
      post({ type: 'error', message: 'Worker is not ready yet.' });
      return;
    }

    if (msg.type === 'init') {
      if (!g.primitiveInit) {
        post({ type: 'error', runId: msg.runId, message: 'primitiveInit unavailable.' });
        return;
      }
      const res = g.primitiveInit(
        new Uint8Array(msg.rgba),
        msg.width,
        msg.height,
        msg.bgHex,
        msg.seedOffset
      );
      if ('error' in res) {
        post({ type: 'error', runId: msg.runId, message: res.error });
        return;
      }
      post({
        type: 'initialized',
        runId: msg.runId,
        width: res.width,
        height: res.height,
        bgColor: res.bgColor,
        initialScore: res.initialScore,
      });
      return;
    }

    if (msg.type === 'search') {
      if (!g.primitiveSearch) {
        post({ type: 'error', runId: msg.runId, message: 'primitiveSearch unavailable.' });
        return;
      }
      const res = g.primitiveSearch(
        msg.step.mode,
        msg.step.alpha,
        msg.step.searchCount
      );
      if ('error' in res) {
        post({ type: 'error', runId: msg.runId, message: res.error });
        return;
      }
      post({
        type: 'candidate',
        runId: msg.runId,
        stepId: msg.step.stepId,
        shape: res.shape,
        alpha: res.alpha,
        energy: res.energy,
      });
      return;
    }

    if (msg.type === 'applyBatch') {
      if (!g.primitiveApplyBatch) {
        post({ type: 'error', runId: msg.runId, message: 'primitiveApplyBatch unavailable.' });
        return;
      }
      const applied = g.primitiveApplyBatch(msg.appliedJson);
      if ('error' in applied) {
        post({ type: 'error', runId: msg.runId, message: applied.error });
        return;
      }
      if (msg.emitSvg) {
        post({
          type: 'applied',
          runId: msg.runId,
          shapes: applied.shapes,
          score: applied.score,
          totalShapes: applied.totalShapes,
        });
      }

      if (msg.nextStep) {
        if (!g.primitiveSearch) {
          post({ type: 'error', runId: msg.runId, message: 'primitiveSearch unavailable.' });
          return;
        }
        const cand = g.primitiveSearch(
          msg.nextStep.mode,
          msg.nextStep.alpha,
          msg.nextStep.searchCount
        );
        if ('error' in cand) {
          post({ type: 'error', runId: msg.runId, message: cand.error });
          return;
        }
        post({
          type: 'candidate',
          runId: msg.runId,
          stepId: msg.nextStep.stepId,
          shape: cand.shape,
          alpha: cand.alpha,
          energy: cand.energy,
        });
      }
      return;
    }

    if (msg.type === 'applyWithRepeat') {
      if (!g.primitiveApply) {
        post({ type: 'error', runId: msg.runId, message: 'primitiveApply unavailable.' });
        return;
      }
      const res = g.primitiveApply(msg.shape, msg.alpha, msg.repeat);
      if ('error' in res) {
        post({ type: 'error', runId: msg.runId, message: res.error });
        return;
      }
      post({
        type: 'appliedWithRepeat',
        runId: msg.runId,
        shapes: res.shapes,
        appliedJson: res.appliedJson,
        score: res.score,
        totalShapes: res.totalShapes,
      });
      return;
    }

    if (msg.type === 'reset') {
      g.primitiveReset?.();
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    post({ type: 'error', message });
  }
};
