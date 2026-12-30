import {
  SHAPE_MODES,
  computeFitnessPct,
  type GenerationSettings,
  type SourceImage,
  type StopMode,
} from '../types/primitive';
import type { GifSpeed } from '../components/ExportPanel';

export interface PoolRunMetrics {
  workerCount: number;
  initDurationMs: number;
  activeGenMs: number;
  stepCount: number;
  totalShapes: number;
  targetShapes: number;
  stopMode: StopMode;
  targetFitness: number;
  initialScore: number;
  finalScore: number;
  initialEstimateMs: number | null;
  stepDurationsMs: number[];
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)}s (${Math.round(ms)}ms)` : `${ms.toFixed(1)}ms`;
}

export function logGenerationMetrics(
  source: SourceImage,
  settings: GenerationSettings,
  metrics: PoolRunMetrics
): void {
  const {
    workerCount,
    initDurationMs,
    activeGenMs,
    stepCount,
    totalShapes,
    targetShapes,
    stopMode,
    targetFitness,
    initialScore,
    finalScore,
    initialEstimateMs,
    stepDurationsMs,
  } = metrics;

  const sortedSteps = [...stepDurationsMs].sort((a, b) => a - b);
  const avgStepMs = stepCount > 0 ? activeGenMs / stepCount : 0;
  const avgShapeMs = totalShapes > 0 ? activeGenMs / totalShapes : 0;
  const shapesPerSec = activeGenMs > 0 ? totalShapes / (activeGenMs / 1000) : 0;
  const fitnessPct = computeFitnessPct(initialScore, finalScore);

  const shapeLabel =
    SHAPE_MODES.find((m) => m.mode === settings.mode)?.label ?? `Mode ${settings.mode}`;

  let estSummary = 'N/A (Sweet Spot)';
  let estDeltaText = 'N/A';
  let headerEstPart = '';

  if (stopMode === 'fixed' && initialEstimateMs !== null && activeGenMs > 0) {
    const deltaMs = activeGenMs - initialEstimateMs;
    const deltaPct = (deltaMs / initialEstimateMs) * 100;
    const sign = deltaMs >= 0 ? '+' : '';
    estSummary = formatMs(initialEstimateMs);
    estDeltaText = `${sign}${deltaMs.toFixed(0)}ms (${sign}${deltaPct.toFixed(1)}%)`;
    headerEstPart = ` | Est ${(initialEstimateMs / 1000).toFixed(2)}s (${sign}${deltaPct.toFixed(1)}%)`;
  }

  const header = `[Pictorio] ${source.name} | ${totalShapes} shapes in ${(activeGenMs / 1000).toFixed(2)}s (${shapesPerSec.toFixed(1)} shapes/sec) | Match ${fitnessPct.toFixed(1)}%${headerEstPart}`;

  console.groupCollapsed(header);
  console.table({
    'Image': { Value: `${source.name} (${source.originalWidth}x${source.originalHeight} -> ${source.workingWidth}x${source.workingHeight})` },
    'Generation Mode': {
      Value:
        stopMode === 'sweet-spot'
          ? `Sweet Spot (target ${targetFitness}%)`
          : `Fixed Shapes (target ${targetShapes})`,
    },
    'Shape Style': {
      Value: `${shapeLabel} | Opacity ${settings.alpha === 0 ? 'Auto' : `${Math.round((settings.alpha / 255) * 100)}%`} | Batch ${settings.repeat + 1}`,
    },
    'Worker Threads': { Value: workerCount },
    'WASM Init Time': { Value: formatMs(initDurationMs) },
    'Initial Estimated Time': { Value: estSummary },
    'Actual Gen Time': { Value: formatMs(activeGenMs) },
    'Estimate vs Actual': { Value: estDeltaText },
    'Throughput': { Value: `${shapesPerSec.toFixed(2)} shapes/sec` },
    'Avg Time / Shape': { Value: `${avgShapeMs.toFixed(1)}ms` },
    'Avg Time / Step (Batch)': { Value: `${avgStepMs.toFixed(1)}ms (${stepCount} steps)` },
    'Step Latency (min / p50 / p95 / max)': {
      Value:
        sortedSteps.length > 0
          ? `${sortedSteps[0].toFixed(1)}ms / ${percentile(sortedSteps, 50).toFixed(1)}ms / ${percentile(sortedSteps, 95).toFixed(1)}ms / ${sortedSteps[sortedSteps.length - 1].toFixed(1)}ms`
          : 'N/A',
    },
    'Visual Match (Fitness)': {
      Value: `${fitnessPct.toFixed(2)}% (RMSE ${initialScore.toFixed(4)} -> ${finalScore.toFixed(4)})`,
    },
  });
  console.groupEnd();
}

export interface GifExportMetrics {
  imageName: string;
  width: number;
  height: number;
  totalShapes: number;
  frameCount: number;
  speed: GifSpeed;
  frameDelayMs: number;
  encodeDurationMs: number;
  fileSizeBytes: number;
}

export function logGifMetrics(m: GifExportMetrics): void {
  const avgFrameMs = m.frameCount > 0 ? m.encodeDurationMs / m.frameCount : 0;
  const sizeKb = m.fileSizeBytes / 1024;
  console.groupCollapsed(
    `[Pictorio GIF] ${m.imageName} | ${m.frameCount} frames (${m.width}x${m.height}) encoded in ${(m.encodeDurationMs / 1000).toFixed(2)}s (${avgFrameMs.toFixed(1)}ms/frame) | ${sizeKb.toFixed(1)} KB`
  );
  console.table({
    'Output Size': { Value: `${m.width}x${m.height}` },
    'Shapes Included': { Value: m.totalShapes },
    'Frames Encoded': { Value: m.frameCount },
    'Playback Speed': { Value: `${m.speed} (${m.frameDelayMs}ms/frame)` },
    'Total Encode Time': { Value: formatMs(m.encodeDurationMs) },
    'Avg Time / Frame': { Value: `${avgFrameMs.toFixed(1)}ms` },
    'File Size': { Value: `${sizeKb.toFixed(1)} KB (${m.fileSizeBytes.toLocaleString()} bytes)` },
  });
  console.groupEnd();
}
