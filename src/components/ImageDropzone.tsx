import { useRef, useState } from 'react';
import { Upload, Image as ImageIcon } from 'lucide-react';
import { SAMPLE_PHOTOS, type SamplePhoto } from '../lib/samples';

interface ImageDropzoneProps {
  compact?: boolean;
  onSelectFile: (file: File) => void;
  onSelectSample: (sample: SamplePhoto) => void;
  disabled?: boolean;
}

export function ImageDropzone({
  compact = false,
  onSelectFile,
  onSelectSample,
  disabled = false,
}: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.type.startsWith('image/')) return;
    onSelectFile(file);
  };

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5 text-sky-400" />
          Choose Another Photo
        </button>

        <div className="flex items-center gap-1.5 ml-auto">
          <span className="text-xs text-slate-500 hidden sm:inline">Samples:</span>
          {SAMPLE_PHOTOS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectSample(sample)}
              title={`Try ${sample.label}`}
              className="group relative w-9 h-7 rounded-md overflow-hidden border border-slate-700 hover:border-sky-400 transition-all cursor-pointer disabled:opacity-50"
            >
              <img
                src={sample.url}
                alt={sample.label}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform"
              />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto space-y-8 py-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (!disabled) handleFiles(e.dataTransfer.files);
        }}
        onClick={() => !disabled && inputRef.current?.click()}
        className={`relative rounded-2xl border-2 border-dashed p-10 sm:p-14 text-center transition-all cursor-pointer ${
          isDragging
            ? 'border-sky-400 bg-sky-500/10 scale-[1.01]'
            : 'border-slate-700/80 bg-slate-900/60 hover:border-sky-500/60 hover:bg-slate-900/90'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="mx-auto w-14 h-14 rounded-2xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center mb-4">
          <Upload className="w-7 h-7 text-sky-400" />
        </div>
        <h2 className="text-xl font-semibold text-white">
          Drop a photo here, or click to choose one
        </h2>
        <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
          Works with JPG, PNG, and WebP photos — or paste one with{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-xs">Ctrl+V</kbd>.
          Your photo never leaves your device.
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
          <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
          <span>Or try a sample photo</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {SAMPLE_PHOTOS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectSample(sample)}
              className="group relative rounded-xl overflow-hidden border border-slate-800 hover:border-sky-400/80 bg-slate-900 aspect-[4/3] transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:opacity-50"
            >
              <img
                src={sample.url}
                alt={sample.label}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent px-2.5 py-2 text-left">
                <span className="text-xs font-medium text-white">{sample.label}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
