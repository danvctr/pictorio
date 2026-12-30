import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  ChevronDown,
  ChevronUp,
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

const DETAIL_LEVELS = [
  { size: 128, label: 'Fast' },
  { size: 256, label: 'Balanced' },
  { size: 384, label: 'High' },
  { size: 512, label: 'Max' },
];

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
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [editingCount, setEditingCount] = useState(false);
  const [countDraft, setCountDraft] = useState(String(settings.shapeCount));
  const countInputRef = useRef<HTMLInputElement | null>(null);

  const [editingFitness, setEditingFitness] = useState(false);
  const [fitnessDraft, setFitnessDraft] = useState(String(settings.targetFitness));
  const fitnessInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editingCount) {
      countInputRef.current?.focus();
      countInputRef.current?.select();
    }
  }, [editingCount]);

  useEffect(() => {
    if (editingFitness) {
      fitnessInputRef.current?.focus();
      fitnessInputRef.current?.select();
    }
  }, [editingFitness]);

  const startEditingCount = () => {
    setCountDraft(String(settings.shapeCount));
    setEditingCount(true);
  };

  const commitCountDraft = () => {
    const parsed = Number.parseInt(countDraft.trim(), 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      const clamped = Math.min(5000, Math.max(1, parsed));
      onChange({ shapeCount: clamped });
    }
    setEditingCount(false);
  };

  const cancelEditingCount = () => {
    setCountDraft(String(settings.shapeCount));
    setEditingCount(false);
  };

  const startEditingFitness = () => {
    setFitnessDraft(String(settings.targetFitness));
    setEditingFitness(true);
  };

  const commitFitnessDraft = () => {
    const parsed = Number.parseInt(fitnessDraft.trim(), 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      const clamped = Math.min(99, Math.max(10, parsed));
      onChange({ targetFitness: clamped });
    }
    setEditingFitness(false);
  };

  const cancelEditingFitness = () => {
    setFitnessDraft(String(settings.targetFitness));
    setEditingFitness(false);
  };

  const isRunning = status === 'running';
  const isPaused = status === 'paused';
  const isBusyLoading = status === 'loading-wasm';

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
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#3B00C8] to-[#5217e8] hover:from-[#490de0] hover:to-[#6229f5] text-white border border-[#3BC6F5]/35 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-[#3B00C8]/35"
            >
              {hasShapes ? (
                <>
                  <RotateCcw className="w-4 h-4 text-[#3BC6F5]" />
                  Start Over
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current text-[#3BC6F5]" />
                  Create Art
                </>
              )}
            </button>
          )}

          {isRunning && (
            <button
              type="button"
              onClick={onPause}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#E5A002] hover:bg-[#f2ae12] text-surface-950 transition-colors cursor-pointer shadow-lg shadow-[#E5A002]/25"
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
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#3B00C8] to-[#5217e8] hover:from-[#490de0] hover:to-[#6229f5] text-white border border-[#3BC6F5]/35 transition-all cursor-pointer shadow-lg shadow-[#3B00C8]/35"
              >
                <Play className="w-4 h-4 fill-current text-[#3BC6F5]" />
                Continue
              </button>
              <button
                type="button"
                onClick={onGenerate}
                title="Start over with your current settings"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-medium bg-surface-800 hover:bg-surface-700 text-slate-200 border border-surface-700 transition-colors cursor-pointer"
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
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-[#3BC6F5]/10 hover:bg-[#3BC6F5]/20 text-[#3BC6F5] border border-[#3BC6F5]/35 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add 50 More Shapes
          </button>
        )}
      </div>

      {/* Shape Style */}
      <div className="space-y-1.5">
        <label htmlFor="shape-mode" className="block text-xs font-medium text-slate-300">
          Shape Style
        </label>
        <select
          id="shape-mode"
          value={settings.mode}
          onChange={(e) => onChange({ mode: Number(e.target.value) as ShapeMode })}
          className="w-full rounded-xl bg-surface-950 border border-surface-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3BC6F5]"
        >
          {SHAPE_MODES.map((item) => (
            <option key={item.mode} value={item.mode}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {/* Stopping Mode: Fixed Shapes vs Sweet Spot */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-950 border border-surface-700/80">
          <button
            type="button"
            onClick={() => onChange({ stopMode: 'fixed' })}
            className={`py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              settings.stopMode === 'fixed'
                ? 'bg-[#3B00C8]/45 text-[#3BC6F5] border border-[#3BC6F5]/50 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Fixed Shapes
          </button>
          <button
            type="button"
            onClick={() => onChange({ stopMode: 'sweet-spot' })}
            className={`py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              settings.stopMode === 'sweet-spot'
                ? 'bg-[#3B00C8]/45 text-[#E5A002] border border-[#E5A002]/50 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Sweet Spot
          </button>
        </div>

        {settings.stopMode === 'fixed' ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="shape-count" className="font-medium text-slate-300">
                Number of Shapes
              </label>
              {editingCount ? (
                <input
                  ref={countInputRef}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={5000}
                  aria-label="Custom number of shapes"
                  value={countDraft}
                  onChange={(e) => setCountDraft(e.target.value)}
                  onBlur={commitCountDraft}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitCountDraft();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      cancelEditingCount();
                    }
                  }}
                  className="w-20 px-2 py-0.5 rounded-md bg-surface-950 border border-[#3BC6F5] font-mono text-right text-[#3BC6F5] font-semibold focus:outline-none focus:ring-1 focus:ring-[#3BC6F5]"
                />
              ) : (
                <button
                  type="button"
                  onClick={startEditingCount}
                  title="Click to enter a custom number of shapes (1 to 5000)"
                  className="px-2 py-0.5 -mr-1 rounded-md font-mono text-[#3BC6F5] font-semibold hover:bg-[#3BC6F5]/15 border border-transparent hover:border-[#3BC6F5]/40 transition-colors cursor-pointer"
                >
                  {settings.shapeCount}
                </button>
              )}
            </div>
            <input
              id="shape-count"
              type="range"
              min={10}
              max={3000}
              step={10}
              value={Math.min(3000, Math.max(10, settings.shapeCount))}
              onChange={(e) => onChange({ shapeCount: Number(e.target.value) })}
              className="w-full cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>10 (Simple)</span>
              <span>1500 (Detailed)</span>
              <span>3000 (Masterpiece)</span>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="target-fitness" className="font-medium text-slate-300">
                Target Match
              </label>
              {editingFitness ? (
                <input
                  ref={fitnessInputRef}
                  type="number"
                  inputMode="numeric"
                  min={10}
                  max={99}
                  aria-label="Custom target match percentage"
                  value={fitnessDraft}
                  onChange={(e) => setFitnessDraft(e.target.value)}
                  onBlur={commitFitnessDraft}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitFitnessDraft();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      cancelEditingFitness();
                    }
                  }}
                  className="w-20 px-2 py-0.5 rounded-md bg-surface-950 border border-[#E5A002] font-mono text-right text-[#E5A002] font-semibold focus:outline-none focus:ring-1 focus:ring-[#E5A002]"
                />
              ) : (
                <button
                  type="button"
                  onClick={startEditingFitness}
                  title="Click to enter a custom match target (10% to 99%)"
                  className="px-2 py-0.5 -mr-1 rounded-md font-mono text-[#E5A002] font-semibold hover:bg-[#E5A002]/15 border border-transparent hover:border-[#E5A002]/40 transition-colors cursor-pointer"
                >
                  {settings.targetFitness}%
                </button>
              )}
            </div>
            <input
              id="target-fitness"
              type="range"
              min={40}
              max={90}
              step={1}
              value={Math.min(90, Math.max(40, settings.targetFitness))}
              onChange={(e) => onChange({ targetFitness: Number(e.target.value) })}
              className="w-full cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>40% (Loose)</span>
              <span>68% (Sweet Spot)</span>
              <span>90% (Ultra)</span>
            </div>
            <p className="text-[11px] text-slate-400 pt-0.5">
              Stops automatically when your artwork hits this match target (up to 3,000 shapes).
            </p>
          </div>
        )}
      </div>

      {/* Collapsible More Options */}
      <div className="border-t border-surface-700/70 pt-3">
        <button
          type="button"
          onClick={() => setShowMoreOptions((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer py-1"
        >
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#E5A002]" />
            More Options
          </span>
          {showMoreOptions ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showMoreOptions && (
          <div className="mt-4 space-y-4">
            {/* Detail Level */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Detail Level</span>
                <span className="text-slate-500">Faster vs. sharper</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {DETAIL_LEVELS.map((opt) => (
                  <button
                    key={opt.size}
                    type="button"
                    onClick={() => onChange({ workingSize: opt.size })}
                    className={`py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      settings.workingSize === opt.size
                        ? 'bg-[#3B00C8]/35 border-[#3BC6F5]/70 text-[#3BC6F5]'
                        : 'bg-surface-950 border-surface-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Shape Blending / Opacity */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="shape-alpha" className="font-medium text-slate-300">
                  Shape Strength
                </label>
                <span className="font-mono text-[#3BC6F5]">
                  {settings.alpha === 0
                    ? 'Auto'
                    : `${Math.round((settings.alpha / 255) * 100)}%`}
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
                Lower values blend shapes softly. Set to the far left for Auto.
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
                      ? 'bg-[#3B00C8]/35 border-[#3BC6F5]/70 text-[#3BC6F5]'
                      : 'bg-surface-950 border-surface-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Auto
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ bgMode: 'custom' })}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    settings.bgMode === 'custom'
                      ? 'bg-[#3B00C8]/35 border-[#3BC6F5]/70 text-[#3BC6F5]'
                      : 'bg-surface-950 border-surface-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Pick Color
                </button>
                {settings.bgMode === 'custom' && (
                  <input
                    type="color"
                    aria-label="Pick a background color"
                    value={settings.bgColor}
                    onChange={(e) => onChange({ bgColor: e.target.value })}
                    className="w-9 h-8 rounded-lg border border-surface-700 bg-surface-950 cursor-pointer p-0.5"
                  />
                )}
              </div>
            </div>

            {/* Shapes Added at Once */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="shape-repeat" className="font-medium text-slate-300">
                  Shapes Added at Once
                </label>
                <span className="font-mono text-[#3BC6F5]">{settings.repeat + 1}</span>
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
              <p className="text-[11px] text-slate-500">
                Higher numbers finish faster with slightly less detail.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
