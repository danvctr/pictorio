import { useState } from 'react';
import { Download, FileCode2, Image as ImageIcon, Film, Loader2 } from 'lucide-react';
import type { ArtworkResult, SourceImage } from '../types/primitive';
import { downloadSvg } from '../lib/exportSvg';
import { computeScaledDimensions, downloadPng } from '../lib/exportPng';

export type GifSpeed = 'slow' | 'normal' | 'fast';
type PngSizeChoice = 'original' | '1024' | '2048' | '4096';

interface ExportPanelProps {
  source: SourceImage;
  artwork: ArtworkResult;
  gifEncoding: boolean;
  gifProgress: { current: number; total: number } | null;
  onExportGif: (maxEdge: number, speed: GifSpeed) => void;
}

export function ExportPanel({
  source,
  artwork,
  gifEncoding,
  gifProgress,
  onExportGif,
}: ExportPanelProps) {
  const [pngSize, setPngSize] = useState<PngSizeChoice>('original');
  const [gifMaxEdge, setGifMaxEdge] = useState<number>(480);
  const [gifSpeed, setGifSpeed] = useState<GifSpeed>('normal');
  const [pngBusy, setPngBusy] = useState(false);

  const hasShapes = artwork.shapes.length > 0;

  const size1024 = computeScaledDimensions(source.originalWidth, source.originalHeight, 1024);
  const size2048 = computeScaledDimensions(source.originalWidth, source.originalHeight, 2048);
  const size4096 = computeScaledDimensions(source.originalWidth, source.originalHeight, 4096);

  const handlePng = async () => {
    setPngBusy(true);
    try {
      const dims =
        pngSize === 'original'
          ? { width: source.originalWidth, height: source.originalHeight }
          : pngSize === '1024'
            ? size1024
            : pngSize === '2048'
              ? size2048
              : size4096;
      await downloadPng(artwork, source.name, dims.width, dims.height);
    } finally {
      setPngBusy(false);
    }
  };

  const gifPct =
    gifProgress && gifProgress.total > 0
      ? Math.round((gifProgress.current / gifProgress.total) * 100)
      : 0;

  return (
    <div className="rounded-2xl border border-surface-700/80 bg-surface-900/75 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-300">
          <Download className="w-3.5 h-3.5 text-[#3BC6F5]" />
          <span>Download</span>
        </div>
        <span className="text-[11px] text-slate-400">
          {artwork.shapes.length} {artwork.shapes.length === 1 ? 'shape' : 'shapes'}
        </span>
      </div>

      {/* PNG Image Download (Cyan accent) */}
      <div className="space-y-2 rounded-xl bg-surface-950/65 border border-surface-700/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-300">Image Size (PNG)</span>
          <select
            aria-label="PNG image size"
            value={pngSize}
            onChange={(e) => setPngSize(e.target.value as PngSizeChoice)}
            className="rounded-lg bg-surface-900 border border-surface-700 px-2 py-1 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#3BC6F5]"
          >
            <option value="original">
              Original ({source.originalWidth}×{source.originalHeight})
            </option>
            <option value="1024">
              Medium ({size1024.width}×{size1024.height})
            </option>
            <option value="2048">
              Large ({size2048.width}×{size2048.height})
            </option>
            <option value="4096">
              Extra Large ({size4096.width}×{size4096.height})
            </option>
          </select>
        </div>
        <button
          type="button"
          disabled={!hasShapes || pngBusy}
          onClick={handlePng}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#3BC6F5]/15 hover:bg-[#3BC6F5]/25 border border-[#3BC6F5]/45 text-xs font-semibold text-[#79d9fa] transition-colors cursor-pointer disabled:opacity-40"
        >
          {pngBusy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <ImageIcon className="w-3.5 h-3.5 text-[#3BC6F5]" />
          )}
          Download PNG Image
        </button>
      </div>

      {/* Animated GIF Download (Gold accent) */}
      <div className="space-y-2 rounded-xl bg-surface-950/65 border border-surface-700/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-300">Animation (GIF)</span>
          <div className="flex items-center gap-1">
            {[
              { label: 'Small', maxEdge: 360 },
              { label: 'Medium', maxEdge: 480 },
            ].map((opt) => (
              <button
                key={opt.maxEdge}
                type="button"
                disabled={gifEncoding}
                onClick={() => setGifMaxEdge(opt.maxEdge)}
                className={`px-2 py-0.5 rounded text-[11px] border transition-colors cursor-pointer ${
                  gifMaxEdge === opt.maxEdge
                    ? 'bg-[#E5A002]/20 border-[#E5A002]/60 text-[#f7c852]'
                    : 'bg-surface-900 border-surface-700 text-slate-400 hover:text-slate-200'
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
                    ? 'bg-[#E5A002]/20 border-[#E5A002]/60 text-[#f7c852]'
                    : 'bg-surface-900 border-surface-700 text-slate-400 hover:text-slate-200'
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
          onClick={() => onExportGif(gifMaxEdge, gifSpeed)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#E5A002]/15 hover:bg-[#E5A002]/25 border border-[#E5A002]/45 text-xs font-semibold text-[#f7c852] transition-colors cursor-pointer disabled:opacity-40"
        >
          {gifEncoding ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5A002]" />
              Creating GIF ({gifPct}%)…
            </>
          ) : (
            <>
              <Film className="w-3.5 h-3.5 text-[#E5A002]" />
              Download Animated GIF
            </>
          )}
        </button>

        {gifEncoding && (
          <div className="h-1 w-full rounded-full bg-surface-800 overflow-hidden">
            <div
              className="h-full bg-[#E5A002] transition-all duration-150"
              style={{ width: `${gifPct}%` }}
            />
          </div>
        )}
      </div>

      {/* SVG Vector Download (Violet accent) */}
      <button
        type="button"
        disabled={!hasShapes}
        onClick={() =>
          downloadSvg(artwork, source.name, source.originalWidth, source.originalHeight)
        }
        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#3B00C8]/25 hover:bg-[#3B00C8]/40 border border-[#3B00C8]/70 text-sm font-medium text-white transition-colors cursor-pointer disabled:opacity-40"
      >
        <span className="inline-flex items-center gap-2">
          <FileCode2 className="w-4 h-4 text-[#3BC6F5]" />
          Download SVG
        </span>
        <span className="text-xs text-slate-300">Scales to any size</span>
      </button>
    </div>
  );
}
