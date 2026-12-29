import { useCallback, useMemo, useRef, useState } from 'react';
import { Columns2, Eye, Layers, Clock } from 'lucide-react';
import type { ArtworkResult, EngineStatus, SourceImage } from '../types/primitive';

interface PreviewStageProps {
  source: SourceImage;
  artwork: ArtworkResult | null;
  status: EngineStatus;
  stepIndex: number;
  targetSteps: number;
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
  stepIndex,
  targetSteps,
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

  const progressPct =
    targetSteps > 0 ? Math.min(100, Math.round((stepIndex / targetSteps) * 100)) : 0;

  const etaMs = useMemo(() => {
    if (status !== 'running' || stepIndex <= 0 || stepIndex >= targetSteps) return null;
    const perStep = elapsedMs / stepIndex;
    return perStep * (targetSteps - stepIndex);
  }, [status, stepIndex, targetSteps, elapsedMs]);

  const innerSvgMarkup = useMemo(() => {
    if (!artwork) return '';
    return artwork.shapes.join('\n');
  }, [artwork]);

  const similarityPct = useMemo(() => {
    if (!artwork || artwork.initialScore <= 0) return null;
    const raw = (1 - artwork.currentScore) * 100;
    return Math.max(0, Math.min(99.9, raw)).toFixed(1);
  }, [artwork]);

  return (
    <div className="space-y-3">
      {/* Toolbar above preview */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-medium text-slate-200 truncate max-w-[200px]">
            {source.name}
          </span>
          <span className="text-slate-600">•</span>
          <span>
            {source.originalWidth}×{source.originalHeight}
          </span>
          <span className="hidden sm:inline text-slate-600">→</span>
          <span className="hidden sm:inline text-slate-500">
            working {source.workingWidth}×{source.workingHeight}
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
                ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:bg-slate-800'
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
            title="Hold to view original photo"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border bg-slate-900 border-slate-700/80 text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer select-none disabled:opacity-40"
          >
            <Eye className="w-3.5 h-3.5" />
            Hold Original
          </button>
        </div>
      </div>

      {/* Main Canvas Stage */}
      <div className="rounded-2xl border border-slate-800 bg-checkerboard p-3 sm:p-4 flex items-center justify-center overflow-hidden min-h-[320px] sm:min-h-[440px]">
        <div
          ref={stageRef}
          style={{
            aspectRatio: `${source.originalWidth} / ${source.originalHeight}`,
          }}
          className="relative w-full max-h-[68vh] mx-auto rounded-xl overflow-hidden shadow-2xl shadow-black/60 select-none bg-slate-900"
        >
          {/* Base Layer: Generated Geometric SVG */}
          {artwork ? (
            <svg
              viewBox={`0 0 ${artwork.width} ${artwork.height}`}
              className="w-full h-full block"
              preserveAspectRatio="none"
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

          {/* Hold Original Overlay */}
          {artwork && showOriginalOnly && (
            <img
              src={source.previewUrl}
              alt="Original"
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
                  alt="Original"
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Corner badges */}
              <div className="absolute top-3 left-3 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-950/75 text-white border border-white/15 pointer-events-none">
                Original
              </div>
              <div className="absolute top-3 right-3 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-950/75 text-sky-300 border border-sky-400/30 pointer-events-none">
                Pictorio ({artwork.shapes.length})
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
                <div className="absolute w-8 h-8 rounded-full bg-slate-950/90 border-2 border-white shadow-lg flex items-center justify-center text-white">
                  <Columns2 className="w-4 h-4" />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Live Progress & Telemetry Footer */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 px-4 py-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              {artwork ? artwork.shapes.length : 0} shapes
              {targetSteps > 0 && (
                <span className="text-slate-500">
                  (step {stepIndex}/{targetSteps})
                </span>
              )}
            </span>

            {similarityPct && (
              <span className="hidden sm:inline text-slate-400">
                Match: <strong className="text-slate-200">{similarityPct}%</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatDuration(elapsedMs)}
              {etaMs !== null && (
                <span className="text-sky-300 ml-1">~{formatDuration(etaMs)} left</span>
              )}
            </span>
            <span className="uppercase tracking-wider text-[11px] font-semibold text-slate-300">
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

        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              status === 'completed'
                ? 'bg-emerald-400'
                : status === 'paused'
                  ? 'bg-amber-400'
                  : 'bg-gradient-to-r from-sky-400 to-indigo-400'
            }`}
            style={{ width: `${status === 'completed' ? 100 : progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
