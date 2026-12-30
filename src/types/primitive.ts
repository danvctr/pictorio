export enum ShapeMode {
  Combo = 0,
  Triangle = 1,
  Rectangle = 2,
  Ellipse = 3,
  Circle = 4,
  RotatedRectangle = 5,
  Beziers = 6,
  RotatedEllipse = 7,
  Polygon = 8,
}

export interface ShapeModeInfo {
  mode: ShapeMode;
  label: string;
  shortLabel: string;
}

export const SHAPE_MODES: ShapeModeInfo[] = [
  { mode: ShapeMode.Triangle, label: 'Triangles', shortLabel: 'Triangles' },
  { mode: ShapeMode.Combo, label: 'Mix of Shapes', shortLabel: 'Mixed' },
  { mode: ShapeMode.Circle, label: 'Circles', shortLabel: 'Circles' },
  { mode: ShapeMode.Ellipse, label: 'Ovals', shortLabel: 'Ovals' },
  { mode: ShapeMode.RotatedEllipse, label: 'Tilted Ovals', shortLabel: 'Tilted Ovals' },
  { mode: ShapeMode.Rectangle, label: 'Rectangles', shortLabel: 'Rectangles' },
  { mode: ShapeMode.RotatedRectangle, label: 'Tilted Rectangles', shortLabel: 'Tilted Rects' },
  { mode: ShapeMode.Polygon, label: 'Polygons', shortLabel: 'Polygons' },
  { mode: ShapeMode.Beziers, label: 'Curved Lines', shortLabel: 'Curves' },
];

export type StopMode = 'fixed' | 'sweet-spot';

export interface GenerationSettings {
  mode: ShapeMode;
  stopMode: StopMode;
  shapeCount: number;
  targetFitness: number; // 10-99 (% error reduction for Sweet Spot mode)
  alpha: number; // 0 = auto, 1-255 fixed opacity
  workingSize: number; // 128 | 256 | 384 | 512
  bgMode: 'auto' | 'custom';
  bgColor: string;
  repeat: number; // extra shapes per iteration (0-5)
}

export function computeFitnessPct(initialScore: number, currentScore: number): number {
  if (initialScore <= 0) return 100;
  const pct = (1 - currentScore / initialScore) * 100;
  return Math.max(0, Math.min(100, pct));
}

export interface Preset {
  id: string;
  name: string;
  tagline: string;
  accent: string;
  settings: Partial<GenerationSettings>;
}

export const PRESETS: Preset[] = [
  {
    id: 'low-poly',
    name: 'Low-Poly Triangles',
    tagline: 'Sharp, faceted look',
    accent: 'from-[#3B00C8]/45 to-[#3BC6F5]/20 border-[#3BC6F5]/60',
    settings: {
      mode: ShapeMode.Triangle,
      shapeCount: 150,
      alpha: 128,
      repeat: 0,
    },
  },
  {
    id: 'impressionist',
    name: 'Painted Circles',
    tagline: 'Soft, dotted look',
    accent: 'from-[#E5A002]/30 to-[#3B00C8]/35 border-[#E5A002]/60',
    settings: {
      mode: ShapeMode.Circle,
      shapeCount: 200,
      alpha: 128,
      repeat: 0,
    },
  },
  {
    id: 'abstract-mixed',
    name: 'Mixed Shapes',
    tagline: 'A blend of different shapes',
    accent: 'from-[#3B00C8]/50 via-[#3BC6F5]/20 to-[#E5A002]/25 border-[#3BC6F5]/55',
    settings: {
      mode: ShapeMode.Combo,
      shapeCount: 150,
      alpha: 128,
      repeat: 0,
    },
  },
  {
    id: 'stained-glass',
    name: 'Stained Glass',
    tagline: 'Bold, colorful tiles',
    accent: 'from-[#3BC6F5]/30 to-[#3B00C8]/40 border-[#3BC6F5]/60',
    settings: {
      mode: ShapeMode.Polygon,
      shapeCount: 140,
      alpha: 185,
      repeat: 0,
    },
  },
  {
    id: 'modernist-blocks',
    name: 'Brush Strokes',
    tagline: 'Angled block strokes',
    accent: 'from-[#E5A002]/35 to-[#3BC6F5]/20 border-[#E5A002]/60',
    settings: {
      mode: ShapeMode.RotatedRectangle,
      shapeCount: 150,
      alpha: 145,
      repeat: 0,
    },
  },
];

export const DEFAULT_SETTINGS: GenerationSettings = {
  mode: ShapeMode.Triangle,
  stopMode: 'fixed',
  shapeCount: 150,
  targetFitness: 68,
  alpha: 128,
  workingSize: 256,
  bgMode: 'auto',
  bgColor: '#0f172a',
  repeat: 0,
};

export interface SourceImage {
  name: string;
  previewUrl: string;
  originalWidth: number;
  originalHeight: number;
  workingWidth: number;
  workingHeight: number;
  rgba: Uint8ClampedArray;
}

export interface ArtworkResult {
  width: number;
  height: number;
  bgColor: string;
  shapes: string[];
  initialScore: number;
  currentScore: number;
}

export type EngineStatus =
  | 'loading-wasm'
  | 'ready'
  | 'running'
  | 'paused'
  | 'completed'
  | 'error';

export interface SearchStepSpec {
  stepId: number;
  mode: ShapeMode;
  alpha: number;
  searchCount: number;
}

export type PrimitiveWorkerRequest =
  | {
      type: 'load';
      wasmExecCode: string;
      wasmModule?: WebAssembly.Module;
      wasmBytes?: ArrayBuffer;
    }
  | {
      type: 'init';
      runId: number;
      rgba: ArrayBuffer;
      width: number;
      height: number;
      bgHex: string;
      seedOffset: number;
    }
  | {
      type: 'search';
      runId: number;
      step: SearchStepSpec;
    }
  | {
      type: 'applyBatch';
      runId: number;
      appliedJson: string;
      emitSvg: boolean;
      nextStep?: SearchStepSpec;
    }
  | {
      type: 'applyWithRepeat';
      runId: number;
      shape: string;
      alpha: number;
      repeat: number;
    }
  | { type: 'reset' };

export type PrimitiveWorkerResponse =
  | { type: 'ready' }
  | {
      type: 'initialized';
      runId: number;
      width: number;
      height: number;
      bgColor: string;
      initialScore: number;
    }
  | {
      type: 'candidate';
      runId: number;
      stepId: number;
      shape: string;
      alpha: number;
      energy: number;
    }
  | {
      type: 'applied';
      runId: number;
      shapes: string[];
      score: number;
      totalShapes: number;
    }
  | {
      type: 'appliedWithRepeat';
      runId: number;
      shapes: string[];
      appliedJson: string;
      score: number;
      totalShapes: number;
    }
  | { type: 'error'; runId?: number; message: string };

export interface GifWorkerRequest {
  type: 'encode';
  width: number;
  height: number;
  outputWidth: number;
  outputHeight: number;
  bgColor: string;
  shapes: string[];
  frameDelayMs: number;
  finalHoldMs: number;
  maxFrames: number;
}

export type GifWorkerResponse =
  | { type: 'progress'; current: number; total: number }
  | { type: 'done'; gifBuffer: ArrayBuffer }
  | { type: 'error'; message: string };
