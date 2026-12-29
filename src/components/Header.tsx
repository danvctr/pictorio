import { ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import type { EngineStatus } from '../types/primitive';

interface HeaderProps {
  status: EngineStatus;
}

export function Header({ status }: HeaderProps) {
  return (
    <header className="border-b border-surface-700/70 bg-surface-950/85 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-surface-900 border border-[#3B00C8]/60 flex items-center justify-center shadow-[0_0_16px_rgba(59,0,200,0.35)]">
            <svg viewBox="0 0 64 64" className="w-6 h-6" aria-hidden="true">
              <polygon points="32,8 58,54 6,54" fill="#3B00C8" fillOpacity="0.95" />
              <polygon points="22,16 54,44 10,50" fill="#3BC6F5" fillOpacity="0.82" />
              <polygon points="36,18 52,54 20,42" fill="#E5A002" fillOpacity="0.88" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-white">Pictorio</h1>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3B00C8]/20 border border-[#3BC6F5]/30 text-slate-100">
            <ShieldCheck className="w-3.5 h-3.5 text-[#E5A002]" />
            <span>100% AI Free</span>
          </div>

          {status === 'loading-wasm' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E5A002]/15 border border-[#E5A002]/40 text-[#f7c852]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5A002]" />
              <span>Getting ready…</span>
            </div>
          )}

          {status === 'error' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/25 text-rose-300">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Something went wrong</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
