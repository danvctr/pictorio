import { useCallback, useMemo, useRef, useState } from 'react';
import { Columns2, Eye, Layers, Clock, Gauge } from 'lucide-react';
import {
  computeFitnessPct,
  type ArtworkResult,
  type EngineStatus,
  type SourceImage,
  type StopMode,
} from '../types/primitive';

interface PreviewStageProps {
  source: SourceImage;
  artwork: ArtworkResult | null;
  status: EngineStatus;
  stopMode: StopMode;
  targetShapes: number;
  targetFitness: number;
  elapsedMs: number;
}

function formatDuration(ms: number): string {
  const secs = Math.max(0, Math.round(ms / 1000));
  if (secs < 60) return `${secs}s`;
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}m ${s}s`;
}

export function PreviewStage({
  source,
  artwork,
  status,
  stopMode,
  targetShapes,
  targetFitness,
  elapsedMs,
}: PreviewStageProps) {
  const [compareMode, setCompareMode] = useState(false);
  const [showOriginalOnly, setShowOriginalOnly] = useState(false);
  const [splitPercent, setSplitPercent] = useState(50);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.min(100, Math.max(0, pct)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const shapeCount = artwork ? artwork.shapes.length : 0;

  const currentFitness = useMemo(() => {
    if (!artwork || artwork.shapes.length === 0) return 0;
    return computeFitnessPct(artwork.initialScore, artwork.currentScore);
  }, [artwork]);

  const progressPct =
    stopMode === 'sweet-spot'
      ? targetFitness > 0
        ? Math.min(100, Math.round((currentFitness / targetFitness) * 100))
        : 0
      : targetShapes > 0
        ? Math.min(100, Math.round((shapeCount / targetShapes) * 100))
        : 0;

  const etaMs = useMemo(() => {
    if (stopMode === 'sweet-spot') return null;
    if (status !== 'running' || shapeCount <= 0 || shapeCount >= targetShapes) return null;
    const perShape = elapsedMs / shapeCount;
    return perShape * (targetShapes - shapeCount);
  }, [stopMode, status, shapeCount, targetShapes, elapsedMs]);

  const shapesPerSec = useMemo(() => {
    if (status !== 'running' || shapeCount <= 0 || elapsedMs < 250) return null;
    return (shapeCount / (elapsedMs / 1000)).toFixed(1);
  }, [status, shapeCount, elapsedMs]);

  const innerSvgMarkup = useMemo(() => {
    if (!artwork) return '';
    return artwork.shapes.join('\n');
  }, [artwork]);

  return (
    <div className="space-y-3">
      {/* Toolbar above preview */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-medium text-slate-200 truncate max-w-[220px]">
            {source.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setCompareMode((v) => !v);
              setShowOriginalOnly(false);
            }}
            disabled={!artwork}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer disabled:opacity-40 ${
              compareMode
                ? 'bg-[#3B00C8]/35 border-[#3BC6F5]/70 text-[#3BC6F5]'
                : 'bg-surface-900 border-surface-700 text-slate-300 hover:bg-surface-800 hover:border-[#3BC6F5]/40'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            Before / After
          </button>

          <button
            type="button"
            onPointerDown={() => setShowOriginalOnly(true)}
            onPointerUp={() => setShowOriginalOnly(false)}
            onPointerLeave={() => setShowOriginalOnly(false)}
            disabled={!artwork}
            title="Hold to view your original photo"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border bg-surface-900 border-surface-700 text-slate-300 hover:bg-surface-800 hover:border-[#E5A002]/50 transition-colors cursor-pointer select-none disabled:opacity-40"
          >
            <Eye className="w-3.5 h-3.5 text-[#E5A002]" />
            Hold for Original
          </button>
        </div>
      </div>

      {/* Main Canvas Stage */}
      <div className="rounded-2xl border border-surface-700/80 bg-checkerboard p-3 sm:p-4 flex items-center justify-center overflow-hidden min-h-[320px] sm:min-h-[440px]">
        <div
          ref={stageRef}
          style={{
            aspectRatio: `${source.originalWidth} / ${source.originalHeight}`,
            width: `min(100%, calc(68vh * ${source.originalWidth} / ${source.originalHeight}))`,
          }}
          className="relative mx-auto rounded-xl overflow-hidden shadow-2xl shadow-black/70 select-none bg-surface-900"
        >
          {/* Base Layer: Generated Geometric SVG */}
          {artwork ? (
            <svg
              viewBox={`0 0 ${artwork.width} ${artwork.height}`}
              className="w-full h-full block"
              preserveAspectRatio="xMidYMid meet"
            >
              <rect
                x="0"
                y="0"
                width={artwork.width}
                height={artwork.height}
                fill={artwork.bgColor}
              />
              <g
                transform="translate(0.5 0.5)"
                dangerouslySetInnerHTML={{ __html: innerSvgMarkup }}
              />
            </svg>
          ) : (
            <img
              src={source.previewUrl}
              alt={source.name}
              className="w-full h-full object-contain block"
            />
          )}

          {/* Hold for Original Overlay */}
          {artwork && showOriginalOnly && (
            <img
              src={source.previewUrl}
              alt="Original photo"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />
          )}

          {/* Before / After Split Slider Overlay */}
          {artwork && compareMode && !showOriginalOnly && (
            <>
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  clipPath: `inset(0 ${100 - splitPercent}% 0 0)`,
                }}
              >
                <img
                  src={source.previewUrl}
                  alt="Original photo"
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Corner badges */}
              <div className="absolute top-3 left-3 px-2 py-0.5 rounded-md text-[11px] font-medium bg-surface-950/80 text-white border border-white/15 pointer-events-none">
                Original
              </div>
              <div className="absolute top-3 right-3 px-2 py-0.5 rounded-md text-[11px] font-medium bg-surface-950/80 text-[#3BC6F5] border border-[#3BC6F5]/40 pointer-events-none">
                Artwork ({shapeCount} shapes)
              </div>

              {/* Interactive drag handle */}
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                style={{ left: `${splitPercent}%` }}
                className="absolute inset-y-0 -translate-x-1/2 w-8 flex items-center justify-center cursor-ew-resize touch-none z-10"
              >
                <div className="w-0.5 h-full bg-white/90 shadow-[0_0_8px_rgba(0,0,0,0.8)]" />
                <div className="absolute w-8 h-8 rounded-full bg-[#3B00C8] border-2 border-[#3BC6F5] shadow-lg flex items-center justify-center text-white">
                  <Columns2 className="w-4 h-4" />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Progress Footer */}
      <div className="rounded-xl border border-surface-700/70 bg-surface-900/75 px-4 py-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 text-slate-200">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Layers className="w-3.5 h-3.5 text-[#3BC6F5]" />
              {stopMode === 'sweet-spot' ? (
                <>
                  {shapeCount} {shapeCount === 1 ? 'shape' : 'shapes'} drawn
                </>
              ) : (
                <>
                  {shapeCount} of {targetShapes} {targetShapes === 1 ? 'shape' : 'shapes'} drawn
                </>
              )}
            </span>
            {stopMode === 'sweet-spot' && shapeCount > 0 && (
              <span className="text-slate-300 font-mono">
                Match{' '}
                <strong className="text-[#E5A002]">{currentFitness.toFixed(1)}%</strong>
                <span className="text-slate-500"> / {targetFitness}%</span>
              </span>
            )}
            {shapesPerSec !== null && (
              <span className="inline-flex items-center gap-1 text-slate-400 font-mono">
                <Gauge className="w-3.5 h-3.5 text-[#E5A002]" />
                {shapesPerSec} shapes/sec
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#E5A002]" />
              {formatDuration(elapsedMs)}
              {etaMs !== null && (
                <span className="text-[#3BC6F5] ml-1">about {formatDuration(etaMs)} left</span>
              )}
            </span>
            <span
              className={`uppercase tracking-wider text-[11px] font-semibold ${
                status === 'completed'
                  ? 'text-[#3BC6F5]'
                  : status === 'paused'
                    ? 'text-[#E5A002]'
                    : 'text-slate-200'
              }`}
            >
              {status === 'running'
                ? `${progressPct}%`
                : status === 'paused'
                  ? 'Paused'
                  : status === 'completed'
                    ? 'Done'
                    : 'Ready'}
            </span>
          </div>
        </div>

        <div className="h-1.5 w-full rounded-full bg-surface-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              status === 'completed'
                ? 'bg-gradient-to-r from-[#3B00C8] via-[#3BC6F5] to-[#3BC6F5]'
                : status === 'paused'
                  ? 'bg-[#E5A002]'
                  : 'bg-gradient-to-r from-[#3B00C8] via-[#3BC6F5] to-[#E5A002]'
            }`}
            style={{ width: `${status === 'completed' ? 100 : progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
