import { ShieldCheck, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import type { EngineStatus } from '../types/primitive';

interface HeaderProps {
  status: EngineStatus;
}

export function Header({ status }: HeaderProps) {
  return (
    <header className="border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-700/80 flex items-center justify-center shadow-inner">
            <svg viewBox="0 0 64 64" className="w-6 h-6" aria-hidden="true">
              <polygon points="32,8 58,54 6,54" fill="#38bdf8" fillOpacity="0.88" />
              <polygon points="22,16 54,44 10,50" fill="#f472b6" fillOpacity="0.72" />
              <polygon points="36,18 52,54 20,42" fill="#fbbf24" fillOpacity="0.78" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-white">Pictorio</h1>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-500/10 text-sky-300 border border-sky-500/20">
                WASM Studio
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              Geometric image art powered by fogleman/primitive
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>100% local &amp; private</span>
          </div>

          {status === 'loading-wasm' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Loading engine…</span>
            </div>
          )}

          {status === 'error' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/25 text-rose-300">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Engine error</span>
            </div>
          )}

          {status !== 'loading-wasm' && status !== 'error' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Engine ready</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
