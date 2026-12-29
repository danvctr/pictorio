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

export interface GenerationSettings {
  mode: ShapeMode;
  shapeCount: number;
  alpha: number; // 0 = auto, 1-255 fixed opacity
  workingSize: number; // 128 | 256 | 384 | 512
  bgMode: 'auto' | 'custom';
  bgColor: string;
  repeat: number; // extra shapes per iteration (0-5)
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
    accent: 'from-sky-500/20 to-indigo-500/20 border-sky-500/40',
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
    accent: 'from-amber-500/20 to-rose-500/20 border-amber-500/40',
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
    accent: 'from-fuchsia-500/20 to-purple-500/20 border-fuchsia-500/40',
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
    accent: 'from-emerald-500/20 to-teal-500/20 border-emerald-500/40',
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
    accent: 'from-orange-500/20 to-red-500/20 border-orange-500/40',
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
  shapeCount: 150,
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

export type PrimitiveWorkerRequest =
  | { type: 'load' }
  | {
      type: 'start';
      rgba: ArrayBuffer;
      width: number;
      height: number;
      bgHex: string;
      mode: ShapeMode;
      targetSteps: number;
      alpha: number;
      repeat: number;
    }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'addMore'; extraSteps: number; mode: ShapeMode; alpha: number; repeat: number }
  | { type: 'stop' };

export type PrimitiveWorkerResponse =
  | { type: 'ready' }
  | { type: 'initialized'; width: number; height: number; bgColor: string; initialScore: number }
  | { type: 'step'; shapes: string[]; score: number; stepIndex: number; targetSteps: number; totalShapes: number }
  | { type: 'paused'; stepIndex: number; targetSteps: number }
  | { type: 'completed'; totalShapes: number; score: number }
  | { type: 'stopped' }
  | { type: 'error'; message: string };

export interface GifWorkerRequest {
  type: 'encode';
  width: number;
  height: number;
  outputWidth: number;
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
