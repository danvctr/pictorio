import { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  SlidersHorizontal,
} from 'lucide-react';
import {
  SHAPE_MODES,
  type EngineStatus,
  type GenerationSettings,
  type ShapeMode,
} from '../types/primitive';

interface ControlPanelProps {
  settings: GenerationSettings;
  status: EngineStatus;
  hasImage: boolean;
  hasShapes: boolean;
  onChange: (next: Partial<GenerationSettings>) => void;
  onGenerate: () => void;
  onPause: () => void;
  onResume: () => void;
  onAddMore: (extraSteps: number) => void;
}

const WORKING_SIZES = [128, 256, 384, 512];

export function ControlPanel({
  settings,
  status,
  hasImage,
  hasShapes,
  onChange,
  onGenerate,
  onPause,
  onResume,
  onAddMore,
}: ControlPanelProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const isRunning = status === 'running';
  const isPaused = status === 'paused';
  const isBusyLoading = status === 'loading-wasm';
  const heavyWarning = settings.shapeCount > 300 || settings.workingSize >= 512;

  return (
    <div className="space-y-5">
      {/* Primary Actions */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          {!isRunning && !isPaused && (
            <button
              type="button"
              disabled={!hasImage || isBusyLoading}
              onClick={onGenerate}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-sky-500/20"
            >
              {hasShapes ? (
                <>
                  <RotateCcw className="w-4 h-4" />
                  Regenerate
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  Generate Art
                </>
              )}
            </button>
          )}

          {isRunning && (
            <button
              type="button"
              onClick={onPause}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4 fill-current" />
              Pause
            </button>
          )}

          {isPaused && (
            <>
              <button
                type="button"
                onClick={onResume}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume
              </button>
              <button
                type="button"
                onClick={onGenerate}
                title="Restart from scratch with current settings"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* +50 Shapes quick continuation when completed or paused */}
        {hasImage && hasShapes && !isRunning && (
          <button
            type="button"
            onClick={() => onAddMore(50)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-800/90 hover:bg-slate-700 text-sky-300 border border-slate-700/80 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add 50 More Shapes (Refine Detail)
          </button>
        )}
      </div>

      {/* Shape Mode */}
      <div className="space-y-1.5">
        <label htmlFor="shape-mode" className="block text-xs font-medium text-slate-300">
          Shape Type
        </label>
        <select
          id="shape-mode"
          value={settings.mode}
          onChange={(e) => onChange({ mode: Number(e.target.value) as ShapeMode })}
          className="w-full rounded-xl bg-slate-900 border border-slate-700/80 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
        >
          {SHAPE_MODES.map((item) => (
            <option key={item.mode} value={item.mode}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {/* Shape Count */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="shape-count" className="font-medium text-slate-300">
            Target Shapes
          </label>
          <span className="font-mono text-sky-300 font-semibold">{settings.shapeCount}</span>
        </div>
        <input
          id="shape-count"
          type="range"
          min={10}
          max={500}
          step={10}
          value={settings.shapeCount}
          onChange={(e) => onChange({ shapeCount: Number(e.target.value) })}
          className="w-full cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-slate-500">
          <span>10 (Abstract)</span>
          <span>150 (Balanced)</span>
          <span>500 (Detailed)</span>
        </div>
      </div>

      {/* Collapsible Advanced Settings */}
      <div className="border-t border-slate-800 pt-3">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer py-1"
        >
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
            Advanced Settings
          </span>
          {showAdvanced ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showAdvanced && (
          <div className="mt-4 space-y-4">
            {/* Working Resolution */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Working Resolution</span>
                <span className="text-slate-500">Speed vs. detail</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {WORKING_SIZES.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onChange({ workingSize: size })}
                    className={`py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                      settings.workingSize === size
                        ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {size}px
                  </button>
                ))}
              </div>
            </div>

            {/* Opacity (Alpha) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="shape-alpha" className="font-medium text-slate-300">
                  Shape Opacity (Alpha)
                </label>
                <span className="font-mono text-sky-300">
                  {settings.alpha === 0
                    ? 'Auto'
                    : `${settings.alpha} (${Math.round((settings.alpha / 255) * 100)}%)`}
                </span>
              </div>
              <input
                id="shape-alpha"
                type="range"
                min={0}
                max={255}
                step={1}
                value={settings.alpha}
                onChange={(e) => onChange({ alpha: Number(e.target.value) })}
                className="w-full cursor-pointer"
              />
              <p className="text-[11px] text-slate-500">
                0 lets the optimizer pick opacity per shape; 128 is the classic translucent look.
              </p>
            </div>

            {/* Background Color */}
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-300">Background Color</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ bgMode: 'auto' })}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    settings.bgMode === 'auto'
                      ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Auto (Average)
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ bgMode: 'custom' })}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    settings.bgMode === 'custom'
                      ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Custom
                </button>
                {settings.bgMode === 'custom' && (
                  <input
                    type="color"
                    aria-label="Custom background color"
                    value={settings.bgColor}
                    onChange={(e) => onChange({ bgColor: e.target.value })}
                    className="w-9 h-8 rounded-lg border border-slate-700 bg-slate-900 cursor-pointer p-0.5"
                  />
                )}
              </div>
            </div>

            {/* Repeat */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="shape-repeat" className="font-medium text-slate-300">
                  Extra Shapes per Step
                </label>
                <span className="font-mono text-sky-300">{settings.repeat}</span>
              </div>
              <input
                id="shape-repeat"
                type="range"
                min={0}
                max={5}
                step={1}
                value={settings.repeat}
                onChange={(e) => onChange({ repeat: Number(e.target.value) })}
                className="w-full cursor-pointer"
              />
            </div>
          </div>
        )}
      </div>

      {/* Gentle Performance Guardrail */}
      {heavyWarning && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>
            High shape counts or 512px working resolution take longer in single-threaded WebAssembly. You can pause and export at any time.
          </span>
        </div>
      )}
    </div>
  );
}
