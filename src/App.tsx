import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  type ArtworkResult,
  type EngineStatus,
  type GenerationSettings,
  type GifWorkerResponse,
  type Preset,
  type SourceImage,
} from './types/primitive';
import type { SamplePhoto } from './lib/samples';
import { preprocessImageSource, resizeExistingSource } from './lib/imagePreprocess';
import { triggerBlobDownload } from './lib/exportSvg';
import { computeScaledDimensions } from './lib/exportPng';
import { PrimitivePool } from './lib/primitivePool';
import { logGenerationMetrics, logGifMetrics } from './lib/metricsLogger';
import { Header } from './components/Header';
import { ImageDropzone } from './components/ImageDropzone';
import { PresetBar } from './components/PresetBar';
import { ControlPanel } from './components/ControlPanel';
import { PreviewStage } from './components/PreviewStage';
import { ExportPanel, type GifSpeed } from './components/ExportPanel';
import { HowItWorks } from './components/HowItWorks';

export function App() {
  const [settings, setSettings] = useState<GenerationSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<EngineStatus>('loading-wasm');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [source, setSource] = useState<SourceImage | null>(null);
  const [artwork, setArtwork] = useState<ArtworkResult | null>(null);
  const [activeStopMode, setActiveStopMode] = useState(DEFAULT_SETTINGS.stopMode);
  const [targetShapes, setTargetShapes] = useState(DEFAULT_SETTINGS.shapeCount);
  const [activeTargetFitness, setActiveTargetFitness] = useState(DEFAULT_SETTINGS.targetFitness);

  // Elapsed timer tracking (pauses cleanly when paused/completed)
  const [elapsedMs, setElapsedMs] = useState(0);
  const runStartRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);

  // GIF encoding state
  const [gifEncoding, setGifEncoding] = useState(false);
  const [gifProgress, setGifProgress] = useState<{ current: number; total: number } | null>(null);

  const poolRef = useRef<PrimitivePool | null>(null);
  const gifWorkerRef = useRef<Worker | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const activeRunContextRef = useRef<{
    source: SourceImage;
    settings: GenerationSettings;
  } | null>(null);

  // Tick elapsed timer smoothly while running
  useEffect(() => {
    if (status !== 'running') return;
    runStartRef.current = performance.now();
    const id = window.setInterval(() => {
      if (runStartRef.current !== null) {
        setElapsedMs(accumulatedMsRef.current + (performance.now() - runStartRef.current));
      }
    }, 250);
    return () => {
      window.clearInterval(id);
      if (runStartRef.current !== null) {
        accumulatedMsRef.current += performance.now() - runStartRef.current;
        runStartRef.current = null;
        setElapsedMs(accumulatedMsRef.current);
      }
    };
  }, [status]);

  // Initialize multi-worker PrimitivePool on mount
  useEffect(() => {
    const pool = new PrimitivePool({
      onReady: () => {
        setStatus((prev) => (prev === 'loading-wasm' ? 'ready' : prev));
      },
      onInitialized: (msg) => {
        setArtwork({
          width: msg.width,
          height: msg.height,
          bgColor: msg.bgColor,
          shapes: [],
          initialScore: msg.initialScore,
          currentScore: msg.initialScore,
        });
        accumulatedMsRef.current = 0;
        runStartRef.current = performance.now();
        setElapsedMs(0);
        setStatus('running');
      },
      onStep: (msg) => {
        setTargetShapes(msg.targetShapes);
        setArtwork((prev) =>
          prev
            ? {
                ...prev,
                shapes: [...prev.shapes, ...msg.shapes],
                currentScore: msg.score,
              }
            : prev
        );
      },
      onPaused: () => {
        setStatus('paused');
      },
      onCompleted: (msg) => {
        setStatus('completed');
        if (activeRunContextRef.current) {
          logGenerationMetrics(
            activeRunContextRef.current.source,
            activeRunContextRef.current.settings,
            msg.metrics
          );
        }
      },
      onError: () => {
        setErrorMessage(
          'Something went wrong while creating your image. Please refresh the page and try again.'
        );
        setStatus('error');
      },
    });

    poolRef.current = pool;
    void pool.load().catch(() => {
      // Handled via onError callback
    });

    return () => {
      pool.dispose();
      poolRef.current = null;
      if (gifWorkerRef.current) {
        gifWorkerRef.current.terminate();
        gifWorkerRef.current = null;
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const startGeneration = useCallback(
    async (src: SourceImage, activeSettings: GenerationSettings) => {
      const pool = poolRef.current;
      if (!pool) return;
      setErrorMessage(null);

      // Re-downscale if detail level changed since last run
      let effectiveSource = src;
      const expectedLongest = Math.min(
        Math.max(src.originalWidth, src.originalHeight),
        activeSettings.workingSize
      );
      const currentLongest = Math.max(src.workingWidth, src.workingHeight);
      if (Math.abs(expectedLongest - currentLongest) > 1) {
        effectiveSource = await resizeExistingSource(src, activeSettings.workingSize);
        setSource(effectiveSource);
      }

      activeRunContextRef.current = {
        source: effectiveSource,
        settings: activeSettings,
      };
      setActiveStopMode(activeSettings.stopMode);
      setTargetShapes(activeSettings.shapeCount);
      setActiveTargetFitness(activeSettings.targetFitness);

      await pool.start({
        rgba: effectiveSource.rgba,
        width: effectiveSource.workingWidth,
        height: effectiveSource.workingHeight,
        bgHex: activeSettings.bgMode === 'custom' ? activeSettings.bgColor : '',
        mode: activeSettings.mode,
        stopMode: activeSettings.stopMode,
        targetShapes: activeSettings.shapeCount,
        targetFitness: activeSettings.targetFitness,
        alpha: activeSettings.alpha,
        repeat: activeSettings.repeat,
      });
    },
    []
  );

  const loadNewImage = useCallback(
    async (input: File | { url: string; name: string }) => {
      try {
        setErrorMessage(null);
        const processed = await preprocessImageSource(input, settings.workingSize);

        if (objectUrlRef.current && objectUrlRef.current !== processed.previewUrl) {
          URL.revokeObjectURL(objectUrlRef.current);
          objectUrlRef.current = null;
        }
        if (input instanceof File) {
          objectUrlRef.current = processed.previewUrl;
        }

        setSource(processed);
        await startGeneration(processed, settings);
      } catch {
        setErrorMessage('Could not open that image. Please try another photo.');
      }
    },
    [settings, startGeneration]
  );

  const handleSelectFile = useCallback(
    (file: File) => {
      void loadNewImage(file);
    },
    [loadNewImage]
  );

  const handleSelectSample = useCallback(
    (sample: SamplePhoto) => {
      void loadNewImage({ url: sample.url, name: sample.name });
    },
    [loadNewImage]
  );

  // Global clipboard paste support (Ctrl+V an image anywhere on the page)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void loadNewImage(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadNewImage]);

  const handleSettingsChange = useCallback((patch: Partial<GenerationSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectPreset = useCallback(
    (preset: Preset) => {
      const next: GenerationSettings = { ...settings, ...preset.settings };
      setSettings(next);
      if (source) {
        void startGeneration(source, next);
      }
    },
    [settings, source, startGeneration]
  );

  const handleGenerate = useCallback(() => {
    if (!source) return;
    void startGeneration(source, settings);
  }, [source, settings, startGeneration]);

  const handlePause = useCallback(() => {
    poolRef.current?.pause();
  }, []);

  const handleResume = useCallback(() => {
    setStatus('running');
    poolRef.current?.resume();
  }, []);

  const handleAddMore = useCallback(
    (extraShapes: number) => {
      setActiveStopMode('fixed');
      setTargetShapes((prev) => (artwork ? artwork.shapes.length + extraShapes : prev + extraShapes));
      setStatus('running');
      poolRef.current?.addMore(extraShapes, settings.mode, settings.alpha, settings.repeat);
    },
    [artwork, settings.mode, settings.alpha, settings.repeat]
  );

  const handleExportGif = useCallback(
    (maxEdge: number, speed: GifSpeed) => {
      if (!source || !artwork || artwork.shapes.length === 0 || gifEncoding) return;

      const delayBySpeed: Record<GifSpeed, number> = {
        slow: 240,
        normal: 140,
        fast: 80,
      };

      const frameDelayMs = delayBySpeed[speed];
      const gifDims = computeScaledDimensions(
        source.originalWidth,
        source.originalHeight,
        maxEdge
      );
      const gifStartedAt = performance.now();
      let encodedFrames = 0;

      setGifEncoding(true);
      setGifProgress({ current: 0, total: 1 });
      setErrorMessage(null);

      if (gifWorkerRef.current) {
        gifWorkerRef.current.terminate();
      }
      const gifWorker = new Worker(
        new URL('./workers/gif.worker.ts', import.meta.url),
        { type: 'module' }
      );
      gifWorkerRef.current = gifWorker;

      gifWorker.onmessage = (event: MessageEvent<GifWorkerResponse>) => {
        const msg = event.data;
        if (msg.type === 'progress') {
          encodedFrames = msg.total;
          setGifProgress({ current: msg.current, total: msg.total });
          return;
        }
        if (msg.type === 'done') {
          const encodeDurationMs = performance.now() - gifStartedAt;
          logGifMetrics({
            imageName: source.name,
            width: gifDims.width,
            height: gifDims.height,
            totalShapes: artwork.shapes.length,
            frameCount: encodedFrames,
            speed,
            frameDelayMs,
            encodeDurationMs,
            fileSizeBytes: msg.gifBuffer.byteLength,
          });
          const blob = new Blob([msg.gifBuffer], { type: 'image/gif' });
          triggerBlobDownload(
            blob,
            `${source.name}-pictorio-${artwork.shapes.length}shapes.gif`
          );
          setGifEncoding(false);
          setGifProgress(null);
          gifWorker.terminate();
          gifWorkerRef.current = null;
          return;
        }
        if (msg.type === 'error') {
          setErrorMessage('Could not create the GIF. Please try again.');
          setGifEncoding(false);
          setGifProgress(null);
          gifWorker.terminate();
          gifWorkerRef.current = null;
        }
      };

      gifWorker.onerror = () => {
        setErrorMessage('Could not create the GIF. Please try again.');
        setGifEncoding(false);
        setGifProgress(null);
      };

      gifWorker.postMessage({
        type: 'encode',
        width: artwork.width,
        height: artwork.height,
        outputWidth: gifDims.width,
        outputHeight: gifDims.height,
        bgColor: artwork.bgColor,
        shapes: artwork.shapes,
        frameDelayMs,
        finalHoldMs: 2500,
        maxFrames: 90,
      });
    },
    [source, artwork, gifEncoding]
  );

  return (
    <div className="min-h-screen flex flex-col text-slate-100">
      <Header status={status} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {errorMessage && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-xs underline text-rose-300 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {!source ? (
          <div className="space-y-8">
            <div className="text-center max-w-2xl mx-auto pt-4 sm:pt-8 space-y-3">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Turn your photos into{' '}
                <span className="bg-gradient-to-r from-[#3BC6F5] via-[#8b5cf6] to-[#E5A002] bg-clip-text text-transparent">
                  geometric art
                </span>
              </h2>
              <p className="text-sm sm:text-base text-slate-400">
                Rebuild any photo using triangles, circles, or other shapes. Free to use, and your photos never leave your device.
              </p>
            </div>

            <ImageDropzone
              onSelectFile={handleSelectFile}
              onSelectSample={handleSelectSample}
              disabled={status === 'error'}
            />

            <div className="max-w-2xl mx-auto">
              <HowItWorks />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left / Main Preview Column */}
            <div className="lg:col-span-8 space-y-4">
              <ImageDropzone
                compact
                onSelectFile={handleSelectFile}
                onSelectSample={handleSelectSample}
                disabled={status === 'error'}
              />

              <PreviewStage
                source={source}
                artwork={artwork}
                status={status}
                stopMode={activeStopMode}
                targetShapes={targetShapes}
                targetFitness={activeTargetFitness}
                elapsedMs={elapsedMs}
              />

              <HowItWorks />
            </div>

            {/* Right Sidebar: Controls, Presets & Exports */}
            <aside className="lg:col-span-4 space-y-5">
              <div className="rounded-2xl border border-surface-700/80 bg-surface-900/75 p-4">
                <ControlPanel
                  settings={settings}
                  status={status}
                  hasImage={Boolean(source)}
                  hasShapes={Boolean(artwork && artwork.shapes.length > 0)}
                  onChange={handleSettingsChange}
                  onGenerate={handleGenerate}
                  onPause={handlePause}
                  onResume={handleResume}
                  onAddMore={handleAddMore}
                />
              </div>

              {artwork && (
                <ExportPanel
                  source={source}
                  artwork={artwork}
                  gifEncoding={gifEncoding}
                  gifProgress={gifProgress}
                  onExportGif={handleExportGif}
                />
              )}

              <div className="rounded-2xl border border-surface-700/80 bg-surface-900/75 p-4">
                <PresetBar settings={settings} onSelectPreset={handleSelectPreset} />
              </div>
            </aside>
          </div>
        )}
      </main>

      <footer className="border-t border-surface-700/60 py-5 px-4 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Made with 🩶 by Dan Victor
          </span>
          <span>
            Based on open-source software by{' '}
            <a
              href="https://github.com/fogleman/primitive"
              target="_blank"
              rel="noreferrer"
              className="text-slate-300 hover:text-[#3BC6F5] underline underline-offset-2"
            >
              Michael Fogleman
            </a>{' '}
            (MIT License)
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
