import { useState } from 'react';
import { Download, FileCode2, Image as ImageIcon, Film, Loader2 } from 'lucide-react';
import type { ArtworkResult, SourceImage } from '../types/primitive';
import { downloadSvg } from '../lib/exportSvg';
import { downloadPng } from '../lib/exportPng';

export type GifSpeed = 'slow' | 'normal' | 'fast';

interface ExportPanelProps {
  source: SourceImage;
  artwork: ArtworkResult;
  gifEncoding: boolean;
  gifProgress: { current: number; total: number } | null;
  onExportGif: (outputWidth: number, speed: GifSpeed) => void;
}

export function ExportPanel({
  source,
  artwork,
  gifEncoding,
  gifProgress,
  onExportGif,
}: ExportPanelProps) {
  const [pngWidth, setPngWidth] = useState<number>(Math.max(1024, source.originalWidth));
  const [gifWidth, setGifWidth] = useState<number>(480);
  const [gifSpeed, setGifSpeed] = useState<GifSpeed>('normal');
  const [pngBusy, setPngBusy] = useState(false);

  const hasShapes = artwork.shapes.length > 0;

  const handlePng = async () => {
    setPngBusy(true);
    try {
      await downloadPng(artwork, source.name, pngWidth);
    } finally {
      setPngBusy(false);
    }
  };

  const gifPct =
    gifProgress && gifProgress.total > 0
      ? Math.round((gifProgress.current / gifProgress.total) * 100)
      : 0;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-300">
          <Download className="w-3.5 h-3.5 text-sky-400" />
          <span>Download</span>
        </div>
        <span className="text-[11px] text-slate-500">
          {artwork.shapes.length} {artwork.shapes.length === 1 ? 'shape' : 'shapes'}
        </span>
      </div>

      {/* PNG Image Download (most common for everyday users) */}
      <div className="space-y-2 rounded-xl bg-slate-950/60 border border-slate-800/80 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-300">Image Size (PNG)</span>
          <select
            aria-label="PNG image size"
            value={pngWidth}
            onChange={(e) => setPngWidth(Number(e.target.value))}
            className="rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-sky-500"
          >
            <option value={source.originalWidth}>
              Original ({source.originalWidth}px)
            </option>
            <option value={1024}>Medium (1024px)</option>
            <option value={2048}>Large (2048px)</option>
            <option value={4096}>Extra Large (4096px)</option>
          </select>
        </div>
        <button
          type="button"
          disabled={!hasShapes || pngBusy}
          onClick={handlePng}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-xs font-semibold text-sky-200 transition-colors cursor-pointer disabled:opacity-40"
        >
          {pngBusy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <ImageIcon className="w-3.5 h-3.5" />
          )}
          Download PNG Image
        </button>
      </div>

      {/* Animated GIF Download */}
      <div className="space-y-2 rounded-xl bg-slate-950/60 border border-slate-800/80 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-300">Animation (GIF)</span>
          <div className="flex items-center gap-1">
            {[
              { label: 'Small', w: 360 },
              { label: 'Medium', w: 480 },
            ].map((opt) => (
              <button
                key={opt.w}
                type="button"
                disabled={gifEncoding}
                onClick={() => setGifWidth(opt.w)}
                className={`px-2 py-0.5 rounded text-[11px] border transition-colors cursor-pointer ${
                  gifWidth === opt.w
                    ? 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">Speed</span>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'slow', label: 'Slow' },
                { id: 'normal', label: 'Normal' },
                { id: 'fast', label: 'Fast' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={gifEncoding}
                onClick={() => setGifSpeed(opt.id)}
                className={`px-2 py-0.5 rounded text-[11px] border transition-colors cursor-pointer ${
                  gifSpeed === opt.id
                    ? 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={!hasShapes || gifEncoding}
          onClick={() => onExportGif(gifWidth, gifSpeed)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/35 text-xs font-semibold text-fuchsia-200 transition-colors cursor-pointer disabled:opacity-40"
        >
          {gifEncoding ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Creating GIF ({gifPct}%)…
            </>
          ) : (
            <>
              <Film className="w-3.5 h-3.5" />
              Download Animated GIF
            </>
          )}
        </button>

        {gifEncoding && (
          <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-fuchsia-400 transition-all duration-150"
              style={{ width: `${gifPct}%` }}
            />
          </div>
        )}
      </div>

      {/* SVG Vector Download */}
      <button
        type="button"
        disabled={!hasShapes}
        onClick={() => downloadSvg(artwork, source.name, source.originalWidth)}
        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-sm font-medium text-white transition-colors cursor-pointer disabled:opacity-40"
      >
        <span className="inline-flex items-center gap-2">
          <FileCode2 className="w-4 h-4 text-emerald-400" />
          Download SVG
        </span>
        <span className="text-xs text-slate-400">Scales to any size</span>
      </button>
    </div>
  );
}
