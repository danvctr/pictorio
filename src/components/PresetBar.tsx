import { Paintbrush } from 'lucide-react';
import { PRESETS, type GenerationSettings, type Preset } from '../types/primitive';

interface PresetBarProps {
  settings: GenerationSettings;
  onSelectPreset: (preset: Preset) => void;
}

export function PresetBar({ settings, onSelectPreset }: PresetBarProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300 uppercase tracking-wider">
        <Paintbrush className="w-3.5 h-3.5 text-[#E5A002]" />
        <span>Quick Styles</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
        {PRESETS.map((preset) => {
          const isActive =
            preset.settings.mode === settings.mode &&
            preset.settings.shapeCount === settings.shapeCount &&
            preset.settings.alpha === settings.alpha;

          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                isActive
                  ? `bg-gradient-to-r ${preset.accent} text-white shadow-sm`
                  : 'bg-surface-950/60 border-surface-700/70 hover:border-[#3BC6F5]/45 hover:bg-surface-800/80 text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{preset.name}</span>
                {isActive && (
                  <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#E5A002]/20 border border-[#E5A002]/40 text-[#f7c852]">
                    Active
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{preset.tagline}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
