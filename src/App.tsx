import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  type ArtworkResult,
  type EngineStatus,
  type GenerationSettings,
  type GifWorkerResponse,
  type Preset,
  type PrimitiveWorkerResponse,
  type SourceImage,
} from './types/primitive';
import type { SamplePhoto } from './lib/samples';
import { preprocessImageSource, resizeExistingSource } from './lib/imagePreprocess';
import { triggerBlobDownload } from './lib/exportSvg';
import { Header } from './components/Header';
import { ImageDropzone } from './components/ImageDropzone';
import { PresetBar } from './components/PresetBar';
import { ControlPanel } from './components/ControlPanel';
import { PreviewStage } from './components/PreviewStage';
import { ExportPanel } from './components/ExportPanel';

export function App() {
  const [settings, setSettings] = useState<GenerationSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<EngineStatus>('loading-wasm');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [source, setSource] = useState<SourceImage | null>(null);
  const [artwork, setArtwork] = useState<ArtworkResult | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetSteps, setTargetSteps] = useState(DEFAULT_SETTINGS.shapeCount);

  // Elapsed timer tracking (pauses cleanly when paused/completed)
  const [elapsedMs, setElapsedMs] = useState(0);
  const runStartRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);

  // GIF encoding state
  const [gifEncoding, setGifEncoding] = useState(false);
  const [gifProgress, setGifProgress] = useState<{ current: number; total: number } | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const gifWorkerRef = useRef<Worker | null>(null);
  const objectUrlRef = useRef<string | null>(null);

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

  // Initialize Primitive WASM Web Worker on mount
  useEffect(() => {
    const worker = new Worker(
      new URL('./workers/primitive.worker.ts', import.meta.url),
      { type: 'module' }
    );
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<PrimitiveWorkerResponse>) => {
      const msg = event.data;
      if (msg.type === 'ready') {
        setStatus((prev) => (prev === 'loading-wasm' ? 'ready' : prev));
        return;
      }
      if (msg.type === 'initialized') {
        setArtwork({
          width: msg.width,
          height: msg.height,
          bgColor: msg.bgColor,
          shapes: [],
          initialScore: msg.initialScore,
          currentScore: msg.initialScore,
        });
        setStepIndex(0);
        accumulatedMsRef.current = 0;
        runStartRef.current = performance.now();
        setElapsedMs(0);
        setStatus('running');
        return;
      }
      if (msg.type === 'step') {
        setStepIndex(msg.stepIndex);
        setTargetSteps(msg.targetSteps);
        setArtwork((prev) =>
          prev
            ? {
                ...prev,
                shapes: [...prev.shapes, ...msg.shapes],
                currentScore: msg.score,
              }
            : prev
        );
        return;
      }
      if (msg.type === 'paused') {
        setStatus('paused');
        return;
      }
      if (msg.type === 'completed') {
        setStatus('completed');
        return;
      }
      if (msg.type === 'stopped') {
        setStatus('ready');
        return;
      }
      if (msg.type === 'error') {
        setErrorMessage(msg.message);
        setStatus('error');
      }
    };

    worker.onerror = () => {
      setErrorMessage('Something went wrong while creating your image. Please refresh the page and try again.');
      setStatus('error');
    };

    worker.postMessage({ type: 'load' });

    return () => {
      worker.terminate();
      workerRef.current = null;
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
      const worker = workerRef.current;
      if (!worker) return;
      setErrorMessage(null);

      // Re-downscale if working resolution changed since last run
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

      // Copy RGBA buffer so we can transfer ownership cleanly without neutering source.rgba
      const copy = effectiveSource.rgba.slice().buffer;
      setTargetSteps(activeSettings.shapeCount);

      worker.postMessage(
        {
          type: 'start',
          rgba: copy,
          width: effectiveSource.workingWidth,
          height: effectiveSource.workingHeight,
          bgHex: activeSettings.bgMode === 'custom' ? activeSettings.bgColor : '',
          mode: activeSettings.mode,
          targetSteps: activeSettings.shapeCount,
          alpha: activeSettings.alpha,
          repeat: activeSettings.repeat,
        },
        [copy]
      );
    },
    []
  );

  const loadNewImage = useCallback(
    async (input: File | { url: string; name: string }) => {
      try {
        setErrorMessage(null);
        const processed = await preprocessImageSource(input, settings.workingSize);

        // Revoke previous blob URL if one existed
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
    workerRef.current?.postMessage({ type: 'pause' });
  }, []);

  const handleResume = useCallback(() => {
    setStatus('running');
    workerRef.current?.postMessage({ type: 'resume' });
  }, []);

  const handleAddMore = useCallback(
    (extraSteps: number) => {
      setTargetSteps((prev) => prev + extraSteps);
      setStatus('running');
      workerRef.current?.postMessage({
        type: 'addMore',
        extraSteps,
        mode: settings.mode,
        alpha: settings.alpha,
        repeat: settings.repeat,
      });
    },
    [settings.mode, settings.alpha, settings.repeat]
  );

  const handleExportGif = useCallback(
    (outputWidth: number) => {
      if (!source || !artwork || artwork.shapes.length === 0 || gifEncoding) return;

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
          setGifProgress({ current: msg.current, total: msg.total });
          return;
        }
        if (msg.type === 'done') {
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
        outputWidth,
        bgColor: artwork.bgColor,
        shapes: artwork.shapes,
        frameDelayMs: 60,
        finalHoldMs: 1600,
        maxFrames: 75,
      });
    },
    [source, artwork, gifEncoding]
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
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
                <span className="bg-gradient-to-r from-sky-400 via-indigo-400 to-fuchsia-400 bg-clip-text text-transparent">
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
                stepIndex={stepIndex}
                targetSteps={targetSteps}
                elapsedMs={elapsedMs}
              />
            </div>

            {/* Right Sidebar: Controls, Presets & Exports */}
            <aside className="lg:col-span-4 space-y-5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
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

              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <PresetBar settings={settings} onSelectPreset={handleSelectPreset} />
              </div>
            </aside>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-900 py-5 px-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Pictorio — Your photos stay on your device and are never uploaded.
          </span>
          <span>
            Based on open-source software by{' '}
            <a
              href="https://github.com/fogleman/primitive"
              target="_blank"
              rel="noreferrer"
              className="text-slate-400 hover:text-sky-300 underline underline-offset-2"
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
