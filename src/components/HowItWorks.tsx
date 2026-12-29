import { useId, useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle, Sparkles } from 'lucide-react';

interface HowItWorksProps {
  className?: string;
}

const STEPS = [
  {
    title: '1. Start with a solid background',
    body: 'Pictorio fills a blank canvas with the average color of your photo (or the background color you choose).',
  },
  {
    title: '2. Test random shapes',
    body: 'To add the next shape, it tries hundreds of random triangles, circles, or other shapes and measures how close each one gets to your photo.',
  },
  {
    title: '3. Mutate and evolve',
    body: 'It takes the best matches and tweaks them over and over: shifting corners, changing size, rotating, and adjusting color until the fit stops improving.',
  },
  {
    title: '4. Keep the winner and repeat',
    body: 'The single shape that improves the picture the most is painted onto the canvas. Pictorio repeats this cycle one shape at a time until your artwork is complete.',
  },
];

export function HowItWorks({ className = '' }: HowItWorksProps) {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  return (
    <section
      className={`rounded-2xl border border-slate-800/90 bg-slate-900/60 overflow-hidden ${className}`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-800/40 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <HelpCircle className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="text-sm font-medium text-slate-100">How it works</span>
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            Built via evolution, not AI
          </span>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {open && (
        <div
          id={contentId}
          className="px-4 pb-5 pt-2 border-t border-slate-800/80 space-y-4 text-sm text-slate-300 leading-relaxed"
        >
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-3 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-emerald-100/95">
              <strong className="font-semibold text-white">No AI art generation.</strong>{' '}
              Pictorio does not use generative AI, neural networks, or outside servers. Instead, it uses a classic computer-science technique called{' '}
              <strong className="font-medium text-white">evolution and mutation</strong>{' '}
              running right on your own device.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {STEPS.map((step) => (
              <div
                key={step.title}
                className="rounded-xl bg-slate-950/60 border border-slate-800/80 p-3 space-y-1"
              >
                <h3 className="text-xs font-semibold text-white">{step.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-400">
            Because every picture is made only of simple geometric shapes, you can download it as a crisp SVG that scales to any size, a high-resolution PNG image, or an animated GIF that replays how each shape evolved.
          </p>
        </div>
      )}
    </section>
  );
}
